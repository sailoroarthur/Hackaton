# Anchor program

`backstop` implements `fund_offer`, `accept`, `exercise`, `reclaim`, and `cancel`. Use the commands in [the root README](../README.md). The acceptance, expiry and token rollback boundaries are tested in LiteSVM against the compiled SBF binary.

Regenerate the public IDL with `anchor idl build -p backstop -o programs/backstop/idl/backstop.json -- --locked`. The IDL test checks all five instruction clients against it.
