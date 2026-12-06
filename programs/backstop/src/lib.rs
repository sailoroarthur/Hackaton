#![allow(unexpected_cfgs)]
use anchor_lang::prelude::*;
use anchor_spl::token::{self, CloseAccount, InitializeAccount3, Mint, Token, TokenAccount, TransferChecked};

declare_id!("768L37YQMxcxpUPLirPhkZC9xTGLuQEVrf2jop93uB7o");

const DECIMALS: u8 = 6;

#[program]
pub mod backstop {
    use super::*;

    pub fn fund_offer(
        ctx: Context<FundOffer>,
        nonce: u64,
        lot: u64,
        payout: u64,
        premium: u64,
        accept_until: i64,
        exercise_until: i64,
    ) -> Result<()> {
        let now = Clock::get()?.unix_timestamp;
        require!(lot > 0 && payout > 0 && payout <= lot && premium < payout, PutError::InvalidAmounts);
        require!(now < accept_until && accept_until < exercise_until, PutError::InvalidExpiry);
        require!(
            ctx.accounts.yes_mint.key() != ctx.accounts.collateral_mint.key()
                && ctx.accounts.yes_mint.decimals == DECIMALS
                && ctx.accounts.collateral_mint.decimals == DECIMALS,
            PutError::InvalidMints
        );
        ctx.accounts.offer.set_inner(Offer {
            maker: ctx.accounts.maker.key(),
            holder: Pubkey::default(),
            yes_mint: ctx.accounts.yes_mint.key(),
            collateral_mint: ctx.accounts.collateral_mint.key(),
            nonce,
            lot,
            payout,
            premium,
            accept_until,
            exercise_until,
            bump: ctx.bumps.offer,
            state: OfferState::Open,
        });
        token::initialize_account3(CpiContext::new(
            ctx.accounts.token_program.to_account_info(),
            InitializeAccount3 {
                account: ctx.accounts.vault.to_account_info(),
                mint: ctx.accounts.collateral_mint.to_account_info(),
                authority: ctx.accounts.offer.to_account_info(),
            },
        ))?;
        transfer(
            &ctx.accounts.token_program,
            &ctx.accounts.maker_collateral,
            &ctx.accounts.collateral_mint,
            ctx.accounts.vault.to_account_info(),
            ctx.accounts.maker.to_account_info(),
            payout,
            &[],
        )
    }

    pub fn accept(ctx: Context<Accept>) -> Result<()> {
        let offer = &mut ctx.accounts.offer;
        require!(offer.state == OfferState::Open, PutError::WrongState);
        require!(Clock::get()?.unix_timestamp < offer.accept_until, PutError::OfferExpired);
        require_keys_neq!(offer.maker, ctx.accounts.holder.key(), PutError::SameParty);
        require!(ctx.accounts.holder_yes.amount >= offer.lot, PutError::InsufficientYes);
        require!(ctx.accounts.vault.amount >= offer.payout, PutError::Underfunded);
        transfer(
            &ctx.accounts.token_program,
            &ctx.accounts.holder_collateral,
            &ctx.accounts.collateral_mint,
            ctx.accounts.maker_collateral.to_account_info(),
            ctx.accounts.holder.to_account_info(),
            offer.premium,
            &[],
        )?;
        offer.holder = ctx.accounts.holder.key();
        offer.state = OfferState::Active;
        Ok(())
    }

    pub fn exercise(ctx: Context<Exercise>) -> Result<()> {
        let offer = &mut ctx.accounts.offer;
        require!(offer.state == OfferState::Active, PutError::WrongState);
        require!(Clock::get()?.unix_timestamp < offer.exercise_until, PutError::OfferExpired);
        require!(ctx.accounts.holder_yes.amount >= offer.lot, PutError::InsufficientYes);
        let residual = ctx.accounts.vault.amount.checked_sub(offer.payout).ok_or(PutError::Underfunded)?;
        let nonce = offer.nonce.to_le_bytes();
        let bump = [offer.bump];
        let seeds: &[&[&[u8]]] = &[&[b"offer", offer.maker.as_ref(), &nonce, &bump]];

        transfer(
            &ctx.accounts.token_program,
            &ctx.accounts.holder_yes,
            &ctx.accounts.yes_mint,
            ctx.accounts.maker_yes.to_account_info(),
            ctx.accounts.holder.to_account_info(),
            offer.lot,
            &[],
        )?;
        transfer(
            &ctx.accounts.token_program,
            &ctx.accounts.vault,
            &ctx.accounts.collateral_mint,
            ctx.accounts.holder_collateral.to_account_info(),
            offer.to_account_info(),
            offer.payout,
            seeds,
        )?;
        release_vault(
            &ctx.accounts.token_program,
            &ctx.accounts.vault,
            &ctx.accounts.collateral_mint,
            &ctx.accounts.maker_collateral,
            ctx.accounts.maker.to_account_info(),
            offer.to_account_info(),
            residual,
            seeds,
        )?;
        offer.state = OfferState::Exercised;
        Ok(())
    }

    pub fn reclaim(ctx: Context<Release>) -> Result<()> {
        let offer = &ctx.accounts.offer;
        let deadline = match offer.state {
            OfferState::Open => offer.accept_until,
            OfferState::Active => offer.exercise_until,
            _ => return err!(PutError::WrongState),
        };
        require!(Clock::get()?.unix_timestamp >= deadline, PutError::TooEarly);
        ctx.accounts.release(OfferState::Reclaimed)
    }

    pub fn cancel(ctx: Context<Release>) -> Result<()> {
        require!(ctx.accounts.offer.state == OfferState::Open, PutError::WrongState);
        ctx.accounts.release(OfferState::Canceled)
    }
}

#[derive(Accounts)]
#[instruction(nonce: u64)]
pub struct FundOffer<'info> {
    #[account(mut)]
    pub maker: Signer<'info>,
    #[account(
        init, payer = maker, space = 8 + Offer::INIT_SPACE,
        seeds = [b"offer", maker.key().as_ref(), &nonce.to_le_bytes()], bump
    )]
    pub offer: Account<'info, Offer>,
    /// CHECK: The program allocates this vault PDA for legacy SPL Token and
    /// initializes it with the verified collateral mint and offer authority.
    #[account(
        init, payer = maker, space = TokenAccount::LEN, owner = token_program.key(),
        seeds = [b"vault", offer.key().as_ref()], bump
    )]
    pub vault: UncheckedAccount<'info>,
    pub yes_mint: Account<'info, Mint>,
    pub collateral_mint: Account<'info, Mint>,
    #[account(mut, token::mint = collateral_mint, token::authority = maker)]
    pub maker_collateral: Account<'info, TokenAccount>,
    pub token_program: Program<'info, Token>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct Accept<'info> {
    pub holder: Signer<'info>,
    #[account(
        mut, seeds = [b"offer", offer.maker.as_ref(), &offer.nonce.to_le_bytes()],
        bump = offer.bump, has_one = yes_mint, has_one = collateral_mint
    )]
    pub offer: Account<'info, Offer>,
    #[account(
        seeds = [b"vault", offer.key().as_ref()], bump,
        token::mint = collateral_mint, token::authority = offer
    )]
    pub vault: Account<'info, TokenAccount>,
    /// CHECK: Bound to the stored maker; used only as a token account authority.
    #[account(address = offer.maker)]
    pub maker: UncheckedAccount<'info>,
    pub yes_mint: Account<'info, Mint>,
    pub collateral_mint: Account<'info, Mint>,
    #[account(token::mint = yes_mint, token::authority = holder)]
    pub holder_yes: Account<'info, TokenAccount>,
    #[account(mut, token::mint = collateral_mint, token::authority = holder)]
    pub holder_collateral: Account<'info, TokenAccount>,
    #[account(mut, token::mint = collateral_mint, token::authority = maker)]
    pub maker_collateral: Account<'info, TokenAccount>,
    pub token_program: Program<'info, Token>,
}

#[derive(Accounts)]
pub struct Exercise<'info> {
    pub holder: Signer<'info>,
    #[account(
        mut, seeds = [b"offer", offer.maker.as_ref(), &offer.nonce.to_le_bytes()],
        bump = offer.bump, has_one = holder, has_one = yes_mint, has_one = collateral_mint
    )]
    pub offer: Account<'info, Offer>,
    #[account(
        mut, seeds = [b"vault", offer.key().as_ref()], bump,
        token::mint = collateral_mint, token::authority = offer
    )]
    pub vault: Account<'info, TokenAccount>,
    /// CHECK: Stored maker; receives token-vault rent and is a token account authority.
    #[account(mut, address = offer.maker)]
    pub maker: UncheckedAccount<'info>,
    pub yes_mint: Account<'info, Mint>,
    pub collateral_mint: Account<'info, Mint>,
    #[account(mut, token::mint = yes_mint, token::authority = holder)]
    pub holder_yes: Account<'info, TokenAccount>,
    #[account(mut, token::mint = yes_mint, token::authority = maker)]
    pub maker_yes: Account<'info, TokenAccount>,
    #[account(mut, token::mint = collateral_mint, token::authority = holder)]
    pub holder_collateral: Account<'info, TokenAccount>,
    #[account(mut, token::mint = collateral_mint, token::authority = maker)]
    pub maker_collateral: Account<'info, TokenAccount>,
    pub token_program: Program<'info, Token>,
}

#[derive(Accounts)]
pub struct Release<'info> {
    #[account(mut)]
    pub maker: Signer<'info>,
    #[account(
        mut, seeds = [b"offer", maker.key().as_ref(), &offer.nonce.to_le_bytes()],
        bump = offer.bump, has_one = maker, has_one = collateral_mint
    )]
    pub offer: Account<'info, Offer>,
    #[account(
        mut, seeds = [b"vault", offer.key().as_ref()], bump,
        token::mint = collateral_mint, token::authority = offer
    )]
    pub vault: Account<'info, TokenAccount>,
    pub collateral_mint: Account<'info, Mint>,
    #[account(mut, token::mint = collateral_mint, token::authority = maker)]
    pub maker_collateral: Account<'info, TokenAccount>,
    pub token_program: Program<'info, Token>,
}

impl Release<'_> {
    fn release(&mut self, state: OfferState) -> Result<()> {
        let nonce = self.offer.nonce.to_le_bytes();
        let bump = [self.offer.bump];
        let seeds: &[&[&[u8]]] = &[&[b"offer", self.offer.maker.as_ref(), &nonce, &bump]];
        release_vault(
            &self.token_program,
            &self.vault,
            &self.collateral_mint,
            &self.maker_collateral,
            self.maker.to_account_info(),
            self.offer.to_account_info(),
            self.vault.amount,
            seeds,
        )?;
        self.offer.state = state;
        Ok(())
    }
}

#[allow(clippy::too_many_arguments)]
fn release_vault<'info>(
    program: &Program<'info, Token>,
    vault: &Account<'info, TokenAccount>,
    mint: &Account<'info, Mint>,
    destination: &Account<'info, TokenAccount>,
    rent_recipient: AccountInfo<'info>,
    authority: AccountInfo<'info>,
    residual: u64,
    seeds: &[&[&[u8]]],
) -> Result<()> {
    if residual > 0 {
        transfer(program, vault, mint, destination.to_account_info(), authority.clone(), residual, seeds)?;
    }
    token::close_account(CpiContext::new_with_signer(
        program.to_account_info(),
        CloseAccount {
            account: vault.to_account_info(),
            destination: rent_recipient,
            authority,
        },
        seeds,
    ))
}

fn transfer<'info>(
    program: &Program<'info, Token>,
    from: &Account<'info, TokenAccount>,
    mint: &Account<'info, Mint>,
    to: AccountInfo<'info>,
    authority: AccountInfo<'info>,
    amount: u64,
    seeds: &[&[&[u8]]],
) -> Result<()> {
    token::transfer_checked(
        CpiContext::new_with_signer(
            program.to_account_info(),
            TransferChecked {
                from: from.to_account_info(),
                mint: mint.to_account_info(),
                to,
                authority,
            },
            seeds,
        ),
        amount,
        DECIMALS,
    )
}

#[account]
#[derive(InitSpace)]
pub struct Offer {
    pub maker: Pubkey,
    pub holder: Pubkey,
    pub yes_mint: Pubkey,
    pub collateral_mint: Pubkey,
    pub nonce: u64,
    pub lot: u64,
    pub payout: u64,
    pub premium: u64,
    pub accept_until: i64,
    pub exercise_until: i64,
    pub bump: u8,
    pub state: OfferState,
}

#[derive(AnchorSerialize, AnchorDeserialize, Clone, Copy, PartialEq, Eq, InitSpace)]
pub enum OfferState {
    Open,
    Active,
    Exercised,
    Reclaimed,
    Canceled,
}

#[error_code]
pub enum PutError {
    #[msg("Lot, premium, or payout is invalid")]
    InvalidAmounts,
    #[msg("Offer deadlines must be ordered and in the future")]
    InvalidExpiry,
    #[msg("Expected distinct six-decimal legacy SPL mints")]
    InvalidMints,
    #[msg("Operation is invalid in the current offer state")]
    WrongState,
    #[msg("Offer deadline has passed")]
    OfferExpired,
    #[msg("Maker and holder must differ")]
    SameParty,
    #[msg("Holder does not own the full YES lot")]
    InsufficientYes,
    #[msg("Vault collateral is below the promised payout")]
    Underfunded,
    #[msg("The maker must wait until the applicable expiry")]
    TooEarly,
}
