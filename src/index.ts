import { createRequire } from "node:module";
import { Command } from "commander";
import { loginCommand } from "./commands/login.js";
import { logoutCommand } from "./commands/logout.js";
import { whoamiCommand } from "./commands/whoami.js";
import { messageCommand } from "./commands/message.js";
import { directoryCommand } from "./commands/directory.js";
import { calendarCommand } from "./commands/calendar.js";
import { driveCommand } from "./commands/drive.js";
import { mailCommand } from "./commands/mail.js";
import { taskCommand } from "./commands/task.js";
import { boardCommand } from "./commands/board.js";
import { mcpCommand } from "./commands/mcp-cmd.js";
import { doctorCommand } from "./commands/doctor.js";

const require = createRequire(import.meta.url);
const { version } = require("../package.json") as { version: string };

// 아래 전역 옵션은 서브커맨드에도 같은 이름으로 정의돼 있다. commander는 이때
// 값을 전역 쪽에만 담으므로, 서브커맨드 핸들러는 자기 기본값만 보게 된다.
// (`mail send --dry-run`이 무시돼 실제로 발송되던 원인)
// 따라서 각 커맨드의 action은 opts 인자 대신 cmd.optsWithGlobals()로 읽는다.
const program = new Command()
  .name("nworks")
  .description("NAVER WORKS CLI — built for humans and AI agents")
  .version(version)
  .option("--json", "Always output JSON")
  .option("-v, --verbose", "Debug logging")
  .option("--dry-run", "Print request without calling API")
  .option("-p, --profile <name>", "Profile name", "default");

program.addCommand(loginCommand);
program.addCommand(logoutCommand);
program.addCommand(whoamiCommand);
program.addCommand(messageCommand);
program.addCommand(directoryCommand);
program.addCommand(calendarCommand);
program.addCommand(driveCommand);
program.addCommand(mailCommand);
program.addCommand(taskCommand);
program.addCommand(boardCommand);
program.addCommand(mcpCommand);
program.addCommand(doctorCommand);

program.parse();
