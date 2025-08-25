# Code Generator API

A secure code generator API that creates memorable passphrases using the BIP-39 wordlist from [bitcoin bips repo](https://raw.githubusercontent.com/bitcoin/bips/refs/heads/master/bip-0039/english.txt).

## Documentation

Complete API documentation is available at:
**https://keygen.brachkow.workers.dev/scalar**


## Development

```bash
# Install dependencies
pnpm install

# Start development server
pnpm run dev

# Deploy to Cloudflare Workers
pnpm run deploy
```

## Tech Stack

Built with [Hono](https://hono.dev/), [Zod](https://zod.dev/), and [Cloudflare Workers](https://workers.cloudflare.com/).
