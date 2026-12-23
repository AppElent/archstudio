import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

// Exercise the workflow's actual cleanup step offline, including its project guard.
// Replace both clients with local fixtures before sourcing the script.
const workflow = readFileSync(".github/workflows/preview.yml", "utf8");
const step = workflow
	.split("      - name: Delete Convex preview\n")[1]
	.split("        run: |\n")[1]
	.split("\n      # The Worker")[0];
const project = "roadmaps";
const stubs = `
curl() {
  local target=""
  while (( $# )); do
    case "$1" in
      -o) target="$2"; shift ;;
      */teams/eric-jansen/projects/$PROJECT) echo '{"id":12}'; return ;;
      */deployments/*/delete) echo "POST $1" >&2; echo 200; return ;;
    esac
    shift
  done
  if [[ "$target" == "" ]]; then return 42; fi
  if [[ -f "$TMPDIR/listed" ]]; then echo '[]'; else echo "$FIXTURE"; touch "$TMPDIR/listed"; fi > "$target"
}
gh() {
  case "$2" in
    *state=open*) echo '[2]' ;;
    */pulls/3) echo open ;;
    */pulls/1|*/pulls/4) echo closed ;;
    *) return 42 ;;
  esac
}
`;
const row = (id, deploymentType = "preview") => ({
	name: "site-" + id,
	previewIdentifier: "pr-" + id,
	deploymentType,
});
function run(fixture, selected = project) {
	const temp = mkdtempSync(join(tmpdir(), "preview-test-"));
	const proc = spawnSync("bash", ["-c", stubs + "\n" + step], {
		encoding: "utf8",
		env: {
			PATH: process.env.PATH,
			TMPDIR: temp,
			PROJECT: project,
			FIXTURE: JSON.stringify(fixture),
			CONVEX_DEPLOY_KEY: "preview:eric-jansen:" + selected + "|fixture",
			GITHUB_REPOSITORY: "AppElent/fixture",
			GITHUB_EVENT_ACTION: "closed",
			PREVIEW: "pr-1",
		},
	});
	rmSync(temp, { recursive: true, force: true });
	return proc;
}
const result = run([
	row(1),
	row(2),
	row(3),
	row(4),
	row(1, "prod"),
	row(1, "dev"),
	{ ...row(5), previewIdentifier: "manual" },
]);
assert.equal(result.status, 0, result.stdout + result.stderr);
assert.deepEqual(
	result.stderr.trim().split("\n"),
	[1, 4].map(
		(id) => "POST https://api.convex.dev/v1/deployments/site-" + id + "/delete",
	),
);
assert.equal(run([]).status, 0);
for (const invalid of [
	run([row(1)], "different-project"),
	run({}),
	run([{ deploymentType: "preview" }]),
	run([{ ...row(1), name: "invalid/path" }]),
]) {
	assert.notEqual(invalid.status, 0);
	assert.doesNotMatch(invalid.stderr, /POST/);
}
