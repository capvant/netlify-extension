import { NetlifyExtension } from "@netlify/sdk";

const extension = new NetlifyExtension();

// The funding page only goes into projects where the owner has set a Capvant partner key.
extension.addFunctions("./src/functions", {
  prefix: "capvant",
  shouldInjectFunction: () => Boolean(process.env.CAPVANT_PARTNER_KEY),
});

export { extension };
