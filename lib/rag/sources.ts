export type DocSource = {
  repo: string; // e.g. "polkadot-developers/polkadot-docs"
  cloneUrl: string;
  docsSite?: string; // hosted docs base URL if available
};

// Primary documentation source - start with this one
export const PRIMARY_DOC_SOURCE: DocSource = {
  repo: "polkadot-developers/polkadot-docs",
  cloneUrl: "https://github.com/polkadot-developers/polkadot-docs.git",
  docsSite: "https://docs.polkadot.com",
};

// Additional sources (can be added incrementally)
export const ADDITIONAL_DOC_SOURCES: DocSource[] = [
  {
    repo: "polkadot-js/docs",
    cloneUrl: "https://github.com/polkadot-js/docs.git",
    docsSite: "https://polkadot.js.org/docs",
  },
  {
    repo: "w3f/polkadot-wiki",
    cloneUrl: "https://github.com/w3f/polkadot-wiki.git",
    docsSite: "https://wiki.polkadot.com",
  },
];

// Full list for future use
export const ALL_DOC_SOURCES: DocSource[] = [
  {
    repo: "paritytech/polkadot-sdk",
    cloneUrl: "https://github.com/paritytech/polkadot-sdk.git",
    docsSite: "https://paritytech.github.io/polkadot-sdk",
  },
  {
    repo: "use-ink/ink",
    cloneUrl: "https://github.com/use-ink/ink.git",
    docsSite: "https://use.ink/docs",
  },
  {
    repo: "polkadot-api/polkadot-api",
    cloneUrl: "https://github.com/polkadot-api/polkadot-api.git",
    docsSite: "https://papi.how",
  },
  {
    repo: "dappforce/subsocial-docs",
    cloneUrl: "https://github.com/dappforce/subsocial-docs.git",
    docsSite: "https://dappforce.github.io/docs/",
  },
  {
    repo: "AvaProtocol/OAK-docs",
    cloneUrl: "https://github.com/AvaProtocol/OAK-docs.git",
    docsSite: "https://avaprotocol.org/docs/",
  },
  {
    repo: "papermoonio/polkadot-ecosystem-docs-draft",
    cloneUrl: "https://github.com/papermoonio/polkadot-ecosystem-docs-draft.git",
    docsSite: "https://papermoonio.github.io/polkadot-ecosystem-docs-draft/",
  },
  {
    repo: "MandalaChain/mandala-docs",
    cloneUrl: "https://github.com/MandalaChain/mandala-docs.git",
    docsSite: "https://docs.mandalachain.io",
  },
  {
    repo: "paraspell/docs",
    cloneUrl: "https://github.com/paraspell/docs.git",
    docsSite: "https://paraspell.github.io/docs/",
  },
  {
    repo: "polkadot-cloud/docs",
    cloneUrl: "https://github.com/polkadot-cloud/docs.git",
    docsSite: "https://docs.polkadot.cloud",
  },
];

// Default sources for ingestion (just the primary one to start)
export const POLKADOT_DOC_SOURCES: DocSource[] = [PRIMARY_DOC_SOURCE];

