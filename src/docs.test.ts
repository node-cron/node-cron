import { readFileSync } from "fs";
import ts from "typescript";
import nodeCron from "./node-cron";

// The site in docs/ must cover the public API. A failure here means a page is
// missing, not that the test needs a new exception.
const read = (file: string) => readFileSync(new URL(file, import.meta.url), "utf8");
const page = (name: string) => read(`../docs/src/${name}.md`);
const source = ts.createSourceFile("task.ts", read("./tasks/scheduled-task.ts"), ts.ScriptTarget.Latest, true);

function declaration(name: string) {
  const found = source.statements.find((node): node is ts.InterfaceDeclaration | ts.TypeAliasDeclaration =>
    (ts.isInterfaceDeclaration(node) || ts.isTypeAliasDeclaration(node)) && node.name.text === name);
  if (!found) throw new Error(`${name} not found`);
  return found;
}

function membersOf(name: string): string[] {
  const node = declaration(name);
  const type = ts.isInterfaceDeclaration(node) ? node : node.type as ts.TypeLiteralNode;
  return type.members.map(member => member.name!.getText(source));
}

const methodsOf = (name: string) => {
  const node = declaration(name) as ts.InterfaceDeclaration;
  return node.members.filter(ts.isMethodSignature).map(member => member.name.getText(source));
};

const eventNames = () => (declaration("TaskEvent") as ts.TypeAliasDeclaration & { type: ts.UnionTypeNode })
  .type.types.map(type => ((type as ts.LiteralTypeNode).literal as ts.StringLiteral).text);

const hasHeading = (text: string, method: string) =>
  new RegExp(`^#{2,4} .*\`(task\\.)?${method}\\(`, "m").test(text);

describe("documentation site", () => {
  it("has an API reference section for every function", () => {
    const reference = page("api-reference");
    expect(Object.keys(nodeCron).filter(name => !hasHeading(reference, name))).toEqual([]);
  });

  it("has a section for every ScheduledTask method", () => {
    // Event subscription methods are described together, not one by one.
    const methods = methodsOf("ScheduledTask").filter(name => !["on", "off", "once"].includes(name));
    const lifecycle = page("task-lifecycle");
    expect(methods.filter(name => !hasHeading(lifecycle, name))).toEqual([]);
  });

  it("lists every event", () => {
    const events = page("event-listening");
    expect(eventNames().filter(name => !events.includes(`\`${name}\``))).toEqual([]);
  });

  it("mentions every task option", () => {
    const options = page("scheduling-options");
    expect(membersOf("TaskOptions").filter(name => !new RegExp(`\\b${name}\\b`).test(options))).toEqual([]);
  });
});
