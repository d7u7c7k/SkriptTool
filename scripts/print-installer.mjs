/**
 * `npm run dist:win` 이 끝난 뒤 실행 파일 위치를 한눈에 보여 줍니다.
 *
 * electron-builder 는 `build.directories.output`(여기서는 `release/`)에
 * `SkriptTool-Setup-<버전>.exe` 를 만듭니다. 폴더를 직접 뒤지지 않아도 되도록
 * 어떤 파일이 어디에 생겼는지, 더블클릭하면 되는 파일이 무엇인지 출력합니다.
 */
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const outDir = path.resolve(root, "release");
const pkg = JSON.parse(fs.readFileSync(path.resolve(root, "package.json"), "utf8"));
const version = pkg.version ?? "0.0.0";

const line = "─".repeat(58);
console.log(`\n${line}\n설치 파일 빌드 결과 · SkriptTool v${version}\n${line}`);

if (!fs.existsSync(outDir)) {
  console.log(`✗ ${path.relative(root, outDir)} 폴더가 없습니다.`);
  console.log("  electron-builder 가 실패했을 수 있습니다. 위 로그의 오류를 확인하세요.");
  process.exitCode = 1;
} else {
  const files = fs.readdirSync(outDir);
  const installers = files.filter((name) => /-Setup-.*\.exe$/i.test(name));
  const extras = files.filter((name) => /\.(blockmap|yml)$/i.test(name));
  const unpacked = files.includes("win-unpacked");

  if (installers.length === 0) {
    console.log(`✗ ${path.relative(root, outDir)} 안에 *-Setup-*.exe 가 없습니다.`);
    console.log("  빌드 로그에 'error' 가 있는지 확인하세요.");
    process.exitCode = 1;
  } else {
    for (const name of installers) {
      const full = path.join(outDir, name);
      const mb = (fs.statSync(full).size / 1024 / 1024).toFixed(1);
      console.log(`✓ 설치 파일: ${path.relative(root, full)}  (${mb} MB)`);
    }
    console.log(`\n  이 .exe 를 더블클릭하면 설치됩니다. (설치 후 시작 메뉴 · 바탕화면에 SkriptTool)`);
  }
  if (extras.length > 0) {
    console.log(`  자동 업데이트용 파일: ${extras.join(", ")}`);
  }
  if (unpacked) {
    console.log(`  폴더 실행본: ${path.relative(root, path.join(outDir, "win-unpacked"))}\\SkriptTool.exe`);
  }
  console.log(`${line}\n`);
}
