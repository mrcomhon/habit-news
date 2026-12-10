#!/usr/bin/env node
// Exports the Claude Code transcripts of this project to readable Markdown:
//   ai-history/01-основная-сессия.md  — user messages, assistant answers, one line per tool call
//   ai-history/02-субагенты.md        — briefs, tool calls and reports of sub-agents
//   ai-history/03-первая-попытка.md   — an earlier session in this folder, if there is one
//
// Usage: node scripts/export-ai-history.mjs [--session path/to/session.jsonl]
//
// Where transcripts live: %USERPROFILE%\.claude\projects\<project folder>\<session>.jsonl,
// sub-agents in <session>\subagents\agent-*.jsonl. The folder name is the project path
// with every non-Latin character replaced by "-". If the work was started from another
// folder, the session is found by the start message that mentions ПРОМПТ.md.
//
// What is left out on purpose: tool outputs (too large), the model's hidden reasoning,
// system context (CLAUDE.md, environment, reminders). Text is cleaned of e-mails, tokens
// and personal paths.

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT_DIR = path.join(ROOT, "ai-history");
const PROJECTS_DIR = path.join(os.homedir(), ".claude", "projects");
const PROJECT_NAME = path.basename(ROOT);

/** The work starts with the user's request to run the prompt file. */
const START_MARKERS = ["ПРОМПТ.md", "ПРОМТ.md"];

/**
 * The assistant's reply to the very first message is replaced by a note: it was about
 * opening a separate terminal window on the author's computer, not about the project,
 * and it mentions personal settings of that computer.
 */
const SKIP_FIRST_REPLY = true;

const TOOL_TEXT_LIMIT = 160;

const HANDBACK = "[Subagent hand-back]";
const COMPACT_NOTE =
  "_[Здесь контекст сессии сжат: Claude Code заменил ранние сообщения сводкой для модели и продолжил работу. Сводка — не сообщение автора: в ней пересказ того, что уже есть выше, и настройки компьютера автора, поэтому она не включена.]_";
const HANDBACK_NOTE = "_↩ Субагент сдал отчёт — полный текст в 02-субагенты.md._";

// ---------- reading ----------

function readJsonl(file) {
  const result = [];
  for (const line of fs.readFileSync(file, "utf8").split("\n")) {
    if (!line.trim()) continue;
    try {
      result.push(JSON.parse(line));
    } catch {
      // A line being written right now may be cut; skip it.
    }
  }
  return result;
}

const userText = (entry) => {
  if (entry.type !== "user" || entry.isMeta || !entry.message) return null;
  const { content } = entry.message;
  if (typeof content === "string") return content;
  if (Array.isArray(content)) {
    const texts = content.filter((b) => b.type === "text").map((b) => b.text);
    return texts.length > 0 ? texts.join("\n") : null;
  }
  return null;
};

const hasStartMarker = (text) => START_MARKERS.some((m) => text.includes(m));

/** Sessions of this project: by cwd in the project's own folder, or by the start message elsewhere. */
function findSessions(explicit) {
  if (explicit) return [path.resolve(explicit)];

  const ownFolder = path.join(PROJECTS_DIR, ROOT.replace(/[^A-Za-z0-9]/g, "-"));
  const projectStart = fs.statSync(path.join(ROOT, "package.json")).birthtimeMs - 3 * 3600_000;
  const found = new Set();

  if (fs.existsSync(ownFolder)) {
    for (const name of fs.readdirSync(ownFolder)) {
      if (!name.endsWith(".jsonl")) continue;
      const file = path.join(ownFolder, name);
      if (readJsonl(file).some((e) => e.cwd === ROOT)) found.add(file);
    }
  }

  for (const folder of fs.readdirSync(PROJECTS_DIR)) {
    const dir = path.join(PROJECTS_DIR, folder);
    if (dir === ownFolder || !fs.statSync(dir).isDirectory()) continue;
    for (const name of fs.readdirSync(dir)) {
      if (!name.endsWith(".jsonl")) continue;
      const file = path.join(dir, name);
      if (fs.statSync(file).mtimeMs < projectStart) continue;
      const mentions = readJsonl(file).some((e) => {
        const text = userText(e);
        return text !== null && hasStartMarker(text) && text.includes(PROJECT_NAME);
      });
      if (mentions) found.add(file);
    }
  }
  return [...found];
}

// ---------- cleaning ----------

const escapeRegExp = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

function pathVariants(p) {
  const forward = p.replace(/\\/g, "/");
  const drive = forward.match(/^([A-Za-z]):\/(.*)$/);
  const variants = [p, forward];
  if (drive) variants.push(`/${drive[1].toLowerCase()}/${drive[2]}`);
  return variants;
}

const PROJECT_PATHS = pathVariants(ROOT).map((v) => new RegExp(escapeRegExp(v), "gi"));

const SECRET_PATTERNS = [
  [/\b(?:ghp|gho|ghu|ghs|github_pat)_[A-Za-z0-9_]{20,}/g, "[токен скрыт]"],
  [/\bsk-[A-Za-z0-9_-]{20,}/g, "[ключ скрыт]"],
  [/\bxox[abps]-[A-Za-z0-9-]{10,}/g, "[токен скрыт]"],
  [/\bAKIA[0-9A-Z]{16}\b/g, "[ключ скрыт]"],
  [/\b\d{8,10}:[A-Za-z0-9_-]{35}\b/g, "[токен скрыт]"],
  [/((?:token|secret|password|passwd|api[_-]?key)\s*[=:]\s*)["']?[^\s"'`,;]{8,}/gi, "$1[скрыто]"],
  [/(Bearer\s+)[A-Za-z0-9._~+/=-]{16,}/g, "$1[скрыто]"],
  // One-time login codes (vercel login and the like).
  [/(user_code=)[A-Z0-9-]+/g, "$1[скрыто]"],
  // Transcript folders are named after the home path: .claude/projects/C--Users-<name>-…
  [/(\.claude[\\/]projects[\\/])[^\\/\s"'`<>|]+/g, "$1…"],
];

const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;
/** C:\Users\<name>\, C:/Users/<name>/, /c/Users/<name>/ → ~ */
const HOME_PATH = /(?:[A-Za-z]:[\\/]|\/[a-z]\/)Users[\\/][^\\/\s"'`<>|]+/g;

/** Names of the author's private setup (other projects, messengers, diary) are not part of this work. */
const PERSONAL = /funggame(?:\.ru)?|telegram|телеграм[а-я]*|папк[а-я]* дневника|дневник[а-я]*/gi;

export function clean(text) {
  let result = String(text);
  result = result.replace(PERSONAL, "[личное]");
  for (const re of PROJECT_PATHS) result = result.replace(re, PROJECT_NAME);
  result = result.replace(HOME_PATH, "~");
  result = result.replace(EMAIL, "[email скрыт]");
  for (const [re, replacement] of SECRET_PATTERNS) result = result.replace(re, replacement);
  return result;
}

const ANSI = /\x1b\[[0-9;?]*[A-Za-z]/g;

/** A command the author ran with "!" and its output: as a command line and a code block. */
function renderShell(text) {
  return text
    .replace(/<bash-input>([\s\S]*?)<\/bash-input>/g, (_, cmd) => `Команда в терминале: \`! ${cmd.trim()}\``)
    .replace(
      /<bash-stdout>([\s\S]*?)<\/bash-stdout>\s*<bash-stderr>([\s\S]*?)<\/bash-stderr>/g,
      (_, out, err) => {
        const body = `${out}\n${err}`.replace(ANSI, "").replace(/&gt;/g, ">").replace(/&lt;/g, "<").trim();
        return body ? `Вывод:\n\n\`\`\`\n${body}\n\`\`\`` : "";
      },
    );
}

/** System reminders, command echoes and notifications are not the user's words. */
function cleanUserText(text) {
  const stripped = renderShell(text)
    .replace(/<system-reminder>[\s\S]*?<\/system-reminder>/g, "")
    .replace(/<local-command-[\s\S]*?<\/local-command-[a-z]+>/g, "")
    .trim();
  if (!stripped) return null;
  if (/^<(command-name|task-notification|local-command)/.test(stripped)) return null;
  return clean(stripped);
}

// ---------- formatting ----------

const firstLine = (s) => String(s ?? "").split("\n")[0].trim();
const cut = (s, n = TOOL_TEXT_LIMIT) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);
const rel = (p) => clean(String(p ?? "")).replace(new RegExp(`^${escapeRegExp(PROJECT_NAME)}[\\\\/]`), "");

const timeFormat = new Intl.DateTimeFormat("ru-RU", { hour: "2-digit", minute: "2-digit" });
const dateFormat = new Intl.DateTimeFormat("ru-RU", { day: "numeric", month: "long", year: "numeric" });
const clock = (iso) => (iso ? timeFormat.format(new Date(iso)) : "");

function describeTool(name, input = {}) {
  switch (name) {
    case "Read":
      return `прочитал \`${rel(input.file_path)}\``;
    case "Write":
      return `записал \`${rel(input.file_path)}\``;
    case "Edit":
      return `правка \`${rel(input.file_path)}\``;
    case "Glob":
      return `поиск файлов \`${input.pattern}\``;
    case "Grep":
      return `поиск по коду \`${cut(String(input.pattern), 60)}\``;
    case "Agent":
      return `запустил субагента «${input.description}» (ТЗ — в 02-субагенты.md)`;
    case "SendMessage":
      return "сообщение субагенту";
    case "ToolSearch":
      return "подгрузил описания инструментов";
    case "SubagentHandback":
      return "сдал отчёт основной сессии";
    case "Bash":
    case "PowerShell":
      return clean(input.description ? input.description : cut(firstLine(input.command)));
    default:
      return clean(input.description ?? "");
  }
}

/** Turns one transcript into Markdown blocks. */
function renderEntries(entries, { startIndex = 0, skipFirstReply = false } = {}) {
  const out = [];
  let toolLines = [];
  let userMessages = 0;
  let skipping = false;

  const flushTools = () => {
    if (toolLines.length === 0) return;
    out.push(toolLines.map((l) => `- 🔧 ${l}`).join("\n"));
    toolLines = [];
  };

  for (const entry of entries.slice(startIndex)) {
    // When the context grows long, Claude Code replaces early messages with a summary
    // for the model. It is not the author's message and repeats the local setup.
    if (entry.type === "user" && entry.isCompactSummary) {
      if (!skipping) {
        flushTools();
        out.push(COMPACT_NOTE);
      }
      continue;
    }

    // A report that arrived when the assistant was idle is stored as a service message.
    if (entry.type === "user" && entry.isMeta && String(entry.message?.content ?? "").includes(HANDBACK)) {
      if (!skipping) {
        flushTools();
        out.push(HANDBACK_NOTE);
      }
      continue;
    }

    const raw = userText(entry);
    if (raw !== null) {
      const text = cleanUserText(raw);
      if (!text) continue;
      flushTools();
      userMessages += 1;
      out.push(`### 👤 Пользователь · ${clock(entry.timestamp)}\n\n${text}`);
      if (skipFirstReply && userMessages === 1) {
        skipping = true;
        out.push(
          "_[Ответ ассистента на это сообщение не включён: он открывал отдельное окно терминала " +
            "и проверял настройки компьютера автора, к проекту это не относится. " +
            "Следующим сообщением пользователь попросил делать проект в этой сессии.]_",
        );
      } else {
        skipping = false;
      }
      continue;
    }

    // Messages queued while the assistant was busy: sub-agent reports or user notes.
    if (entry.type === "attachment" && entry.attachment?.type === "queued_command") {
      const prompt = entry.attachment.prompt ?? entry.attachment.content;
      const text = typeof prompt === "string" ? prompt : "";
      if (text.includes(HANDBACK)) {
        if (!skipping) {
          flushTools();
          out.push(HANDBACK_NOTE);
        }
      } else if (text.trim() && !text.includes("<task-notification>")) {
        const cleaned = cleanUserText(text);
        if (cleaned) {
          flushTools();
          out.push(`### 👤 Пользователь · ${clock(entry.timestamp)}\n\n${cleaned}`);
        }
      }
      continue;
    }

    if (entry.type !== "assistant" || skipping) continue;
    for (const block of entry.message?.content ?? []) {
      if (block.type === "text" && block.text.trim()) {
        flushTools();
        out.push(`**🤖 Claude:**\n\n${clean(block.text.trim())}`);
      } else if (block.type === "tool_use") {
        const detail = describeTool(block.name, block.input);
        toolLines.push(detail ? `\`${block.name}\` — ${detail}` : `\`${block.name}\``);
      }
    }
  }
  flushTools();
  return out;
}

function sessionStats(entries) {
  const stamps = entries.map((e) => e.timestamp).filter(Boolean).sort();
  const tools = entries
    .filter((e) => e.type === "assistant")
    .flatMap((e) => e.message?.content ?? [])
    .filter((b) => b.type === "tool_use").length;
  return { first: stamps[0], last: stamps[stamps.length - 1], tools };
}

// ---------- sub-agents ----------

function renderSubagents(sessionFile) {
  const dir = path.join(sessionFile.replace(/\.jsonl$/, ""), "subagents");
  if (!fs.existsSync(dir)) return null;

  const agents = fs
    .readdirSync(dir)
    .filter((name) => name.endsWith(".jsonl"))
    .map((name) => {
      const file = path.join(dir, name);
      const metaFile = file.replace(/\.jsonl$/, ".meta.json");
      const meta = fs.existsSync(metaFile) ? JSON.parse(fs.readFileSync(metaFile, "utf8")) : {};
      const entries = readJsonl(file);
      return { meta, entries, stats: sessionStats(entries) };
    })
    .sort((a, b) => String(a.stats.first).localeCompare(String(b.stats.first)));

  const parts = [
    "# Субагенты",
    "",
    "Основная сессия раздавала независимые части проекта субагентам через инструмент Agent. " +
      "У каждого ниже: ТЗ, которое написала основная сессия, его действия одной строкой и итоговый отчёт. " +
      "Решения по отчётам принимала основная сессия (см. 01-основная-сессия.md).",
    "",
    "Содержание:",
    ...agents.map((a, i) => `${i + 1}. ${a.meta.description ?? "субагент"}`),
  ];

  agents.forEach((agent, i) => {
    const { entries, meta, stats } = agent;
    const brief = entries.map(userText).find((t) => t !== null) ?? "";
    let report = "";
    const actions = [];
    for (const entry of entries) {
      if (entry.type !== "assistant") continue;
      for (const block of entry.message?.content ?? []) {
        if (block.type === "tool_use" && block.name === "SubagentHandback") {
          report = String(block.input?.message ?? "");
        } else if (block.type === "tool_use") {
          const detail = describeTool(block.name, block.input);
          actions.push(`- 🔧 \`${block.name}\`${detail ? ` — ${detail}` : ""}`);
        } else if (block.type === "text" && block.text.trim()) {
          report = block.text.trim();
          actions.push(`- 💬 ${cut(clean(firstLine(block.text)), 200)}`);
        }
      }
    }

    parts.push(
      "",
      "---",
      "",
      `## ${i + 1}. ${meta.description ?? "Субагент"}`,
      "",
      `${clock(stats.first)}–${clock(stats.last)}, вызовов инструментов: ${stats.tools}.`,
      "",
      "### ТЗ от основной сессии",
      "",
      "````markdown",
      clean(brief.trim()),
      "````",
      "",
      "### Действия",
      "",
      actions.join("\n") || "_нет_",
      "",
      "### Отчёт",
      "",
      // Headings inside a report must not break the structure of this document.
      clean(report).replace(/^#{1,6} /gm, "#### ") || "_отчёт не найден_",
    );
  });
  return parts.join("\n") + "\n";
}

// ---------- main ----------

function writeSession(file, entries, { title, intro, startIndex, skipFirstReply }) {
  const stats = sessionStats(entries.slice(startIndex));
  const blocks = renderEntries(entries, { startIndex, skipFirstReply });
  const header = [
    `# ${title}`,
    "",
    `${dateFormat.format(new Date(stats.first))}, ${clock(stats.first)}–${clock(stats.last)}. ` +
      `Вызовов инструментов: ${stats.tools}.`,
    "",
    intro,
    "",
    "Обозначения: 👤 — сообщение пользователя, 🤖 — ответ Claude, 🔧 — вызов инструмента " +
      "(одна строка: какой инструмент и что делал; вывод инструментов не включён).",
    "",
    "---",
    "",
  ].join("\n");
  fs.writeFileSync(file, header + blocks.join("\n\n") + "\n");
  return blocks.length;
}

function main() {
  const explicit = process.argv.includes("--session")
    ? process.argv[process.argv.indexOf("--session") + 1]
    : undefined;
  const sessions = findSessions(explicit).map((file) => {
    const entries = readJsonl(file);
    const assistantCount = entries.filter((e) => e.type === "assistant").length;
    return { file, entries, assistantCount, stats: sessionStats(entries) };
  });
  if (sessions.length === 0) {
    console.error("Транскрипты этого проекта не найдены в", PROJECTS_DIR);
    process.exit(1);
  }

  // The main session is the one with the most work in it.
  sessions.sort((a, b) => b.assistantCount - a.assistantCount);
  const [main, ...others] = sessions;
  fs.mkdirSync(OUT_DIR, { recursive: true });

  const startIndex = Math.max(
    0,
    main.entries.findIndex((e) => {
      const text = userText(e);
      return text !== null && hasStartMarker(text) && text.includes(PROJECT_NAME);
    }),
  );
  const mainBlocks = writeSession(path.join(OUT_DIR, "01-основная-сессия.md"), main.entries, {
    title: "Основная сессия Claude Code",
    intro:
      "Выгружено с сообщения, где пользователь просит выполнить промпт (сам промпт — в " +
      "00-стартовый-промпт.md). Более ранние сообщения этой сессии к проекту не относятся.",
    startIndex,
    skipFirstReply: SKIP_FIRST_REPLY,
  });
  console.log(`01-основная-сессия.md: ${mainBlocks} блоков (${path.basename(main.file)})`);

  const subagents = renderSubagents(main.file);
  if (subagents) {
    fs.writeFileSync(path.join(OUT_DIR, "02-субагенты.md"), subagents);
    console.log("02-субагенты.md: готово");
  }

  const earlier = others.sort((a, b) => String(a.stats.first).localeCompare(String(b.stats.first)));
  if (earlier.length > 0) {
    const blocks = writeSession(path.join(OUT_DIR, "03-первая-попытка.md"), earlier[0].entries, {
      title: "Первая попытка: отдельная сессия в папке проекта",
      intro:
        "Эту сессию открыли в отдельном окне терминала прямо в папке habit-news и закрыли " +
        "через минуту: пользователь решил вести проект в основной сессии. Она успела только " +
        "прочитать промпт и задание. Приложена для полноты истории.",
      startIndex: 0,
      skipFirstReply: false,
    });
    console.log(`03-первая-попытка.md: ${blocks} блоков (${path.basename(earlier[0].file)})`);
  }
}

main();
