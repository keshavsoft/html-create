import { access, writeFile } from "node:fs/promises";
import path from "node:path";
import createSpec from "./pages/create.json" with { type: "json" };
import showSpec from "./pages/show.json" with { type: "json" };
import defaultColumns from "./pages/columns.json" with { type: "json" };
import { returnString } from "json-to-html-zero";

export const PAGE_NAMES = Object.freeze(["create", "show"]);

export const pages = Object.freeze({
    create: createSpec,
    show: showSpec,
    columns: defaultColumns
});

function findNodeById(node, id) {
    if (!node || typeof node !== "object") return null;
    if (node.attributes?.id === id) return node;
    if (Array.isArray(node.children)) {
        for (const child of node.children) {
            const match = findNodeById(child, id);
            if (match) return match;
        }
    }
    return null;
}

function buildStaticTableSpec(columns) {
    return {
        tagName: "table",
        attributes: {
            class: "table table-hover table-striped align-middle border mb-0",
            id: "table-tag-id"
        },
        children: [
            {
                tagName: "colgroup",
                attributes: { id: "table-colgroup-id" },
                children: columns.map(() => ({ tagName: "col" }))
            },
            {
                tagName: "thead",
                attributes: { class: "table-dark", id: "table-header-id" },
                children: [
                    {
                        tagName: "tr",
                        attributes: { id: "table-header-row-id" },
                        children: columns.map((col) => ({
                            tagName: "th",
                            attributes: { class: "py-3 px-3 fw-semibold text-uppercase small" },
                            textContent: col.columnName
                        }))
                    }
                ]
            },
            {
                tagName: "tbody",
                attributes: { id: "table-body-id" },
                children: []
            }
        ]
    };
}

export function buildHtml(pageSpec) {
    return `<!doctype html>\n${returnString(pageSpec, 0)}\n`;
}

export function renderPage(name, { columns = defaultColumns } = {}) {
    if (name === "create") {
        return buildHtml(structuredClone(createSpec));
    }

    if (name === "show") {
        const spec = structuredClone(showSpec);
        const tableSlot = findNodeById(spec, "table");
        if (!tableSlot) {
            throw new Error('Missing id="table" mount slot in show.json.');
        }
        tableSlot.children = [buildStaticTableSpec(columns)];
        return buildHtml(spec);
    }

    throw new Error(`Unknown page "${name}". Expected one of: ${PAGE_NAMES.join(", ")}.`);
}

async function fileExists(filePath) {
    try {
        await access(filePath);
        return true;
    } catch {
        return false;
    }
}

export async function generatePages({
    targets = [],
    cwd = process.cwd(),
    force = false,
    columns = defaultColumns
} = {}) {
    const requested = targets.includes("all") ? PAGE_NAMES : targets;
    const uniqueNames = [...new Set(requested)];
    if (uniqueNames.length === 0) {
        throw new Error(`No page names given. Expected one or more of: ${PAGE_NAMES.join(", ")}, all.`);
    }

    for (const name of uniqueNames) {
        if (!PAGE_NAMES.includes(name)) {
            throw new Error(`Unknown page "${name}". Expected one of: ${PAGE_NAMES.join(", ")}, all.`);
        }
    }

    const created = [];
    const skipped = [];

    for (const name of uniqueNames) {
        const fileName = `${name}.html`;
        const targetPath = path.join(cwd, fileName);

        if (!force && await fileExists(targetPath)) {
            skipped.push(fileName);
            continue;
        }

        const html = renderPage(name, { columns });
        await writeFile(targetPath, html, "utf8");
        created.push(fileName);
    }

    return { created, skipped };
}

export default {
    PAGE_NAMES,
    pages,
    buildHtml,
    renderPage,
    generatePages
};
