import { Command } from "commander";
import { loadCredentials, loadToken, loadUserToken } from "../auth/config.js";
import { output } from "../output/format.js";
import { cliError } from "../output/cli-error.js";

function describeToken(token: { expiresAt: number } | null): {
  valid: boolean;
  expiresAt: string;
} {
  const expiresAt = token?.expiresAt;
  if (typeof expiresAt !== "number" || isNaN(expiresAt) || expiresAt <= 0) {
    return { valid: false, expiresAt: "(no token)" };
  }
  return {
    valid: expiresAt > Date.now() / 1000,
    expiresAt: new Date(expiresAt * 1000).toISOString(),
  };
}

export const whoamiCommand = new Command("whoami")
  .description("Show current authentication status")
  .option("--profile <name>", "Profile name", "default")
  .option("--json", "JSON output")
  .action(async (_opts, cmd: Command) => {
    const opts = cmd.optsWithGlobals();
    try {
      const profile = opts.profile as string;
      const creds = await loadCredentials(profile);
      const token = await loadToken(profile);
      const userToken = await loadUserToken(profile);

      const service = describeToken(token);
      const user = describeToken(userToken);

      output(
        {
          profile,
          serviceAccount: creds.serviceAccount ?? "(not set)",
          clientId: creds.clientId,
          botId: creds.botId ?? "(not set)",
          domainId: creds.domainId ?? "(not set)",
          tokenValid: service.valid,
          tokenExpiresAt: service.expiresAt,
          userOAuthValid: user.valid,
          userOAuthExpiresAt: user.expiresAt,
          userOAuthScope: userToken?.scope ?? "(not set)",
        },
        opts
      );
    } catch (err) {
      cliError(err, opts);
    }
  });
