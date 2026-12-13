import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const THEME_FILE = "/packages/happy-desktop-ui/src/theme.css";
/* The tokens a reference may resolve to: Happy's own, and shadcn's stock set,
   which is vendored verbatim beside it (src/shadcn.css) rather than copied in. */
const THEME_PATHS = ["theme.css", "shadcn.css"].map((file) =>
    fileURLToPath(new URL(`../packages/happy-desktop-ui/src/${file}`, import.meta.url)),
);

const directColorPattern = /#[\da-f]{3,8}\b|\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch)\s*\(/iu;

/* A palette (src/themes/<id>.css, loaded by shadcn-theme-provider) is a shadcn
   theme file: it restates the tokens above with its own literal colours. */
const PALETTE_DIRECTORY = "/packages/happy-desktop-ui/src/themes/";

function isThemeFile(filename) {
    const path = filename.replaceAll("\\", "/");
    return path.endsWith(THEME_FILE) || (path.includes(PALETTE_DIRECTORY) && path.endsWith(".css"));
}

function hasDirectColor(sourceCode, declaration) {
    return directColorPattern.test(sourceCode.getText(declaration.value));
}

const themeVariables = new Set(
    THEME_PATHS.flatMap((path) =>
        [...readFileSync(path, "utf8").matchAll(/(?:^|[;{\n]\s*)(--[\w-]+)\s*:/gu)].map(
            (match) => match[1],
        ),
    ),
);

function referencedVariables(sourceCode, declaration) {
    return [...sourceCode.getText(declaration.value).matchAll(/var\(\s*(--[\w-]+)/gu)].map(
        (match) => match[1],
    );
}

function isColorDeclaration(property) {
    return /^(?:accent-color|background(?:-color)?|border(?:-(?:block|block-end|block-start|bottom|color|inline|inline-end|inline-start|left|right|top))?|box-shadow|caret-color|color|column-rule(?:-color)?|fill|filter|outline(?:-color)?|scrollbar-color|stroke|text-decoration(?:-color)?|text-shadow)$/u.test(
        property.toLowerCase(),
    );
}

const noDirectColor = {
    meta: {
        type: "problem",
        docs: {
            description: "Require CSS colors to be referenced from the central theme.",
        },
        messages: {
            useThemeToken:
                "Direct color values belong in packages/happy-desktop-ui/src/theme.css. Reference a theme token with var(--token) here.",
        },
        schema: [],
    },
    create(context) {
        const { sourceCode } = context;
        if (isThemeFile(context.filename)) return {};

        return {
            Declaration(node) {
                if (node.property.startsWith("--") || !hasDirectColor(sourceCode, node)) return;
                context.report({ node, messageId: "useThemeToken" });
            },
        };
    },
};

const themeColorVariablesOnly = {
    meta: {
        type: "problem",
        docs: {
            description: "Allow literal color custom properties only in the central theme.",
        },
        messages: {
            defineThemeToken:
                "Color custom properties may only be defined in packages/happy-desktop-ui/src/theme.css. Define a theme token there, then reference it with var(--token).",
        },
        schema: [],
    },
    create(context) {
        const { sourceCode } = context;
        if (isThemeFile(context.filename)) return {};

        return {
            Declaration(node) {
                if (!node.property.startsWith("--") || !hasDirectColor(sourceCode, node)) return;
                context.report({ node, messageId: "defineThemeToken" });
            },
        };
    },
};

const themeColorVariableReferencesOnly = {
    meta: {
        type: "problem",
        docs: {
            description: "Require color CSS variable references to resolve to the central theme.",
        },
        messages: {
            missingThemeVariable:
                "{{variable}} is not declared in packages/happy-desktop-ui/src/theme.css. Define it there before referencing it.",
        },
        schema: [],
    },
    create(context) {
        const { sourceCode } = context;
        if (isThemeFile(context.filename)) return {};

        return {
            Declaration(node) {
                if (!isColorDeclaration(node.property)) return;
                for (const variable of referencedVariables(sourceCode, node)) {
                    if (!themeVariables.has(variable)) {
                        context.report({
                            node,
                            messageId: "missingThemeVariable",
                            data: { variable },
                        });
                    }
                }
            },
        };
    },
};

export default {
    meta: { name: "eslint-plugin-happy-theme", version: "0.1.0" },
    rules: {
        "no-direct-color": noDirectColor,
        "theme-color-variables-only": themeColorVariablesOnly,
        "theme-color-variable-references-only": themeColorVariableReferencesOnly,
    },
};
