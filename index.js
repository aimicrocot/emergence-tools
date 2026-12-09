// Emergence Tools v0.1 — минимальные "настоящие" тулзы для SillyTavern.
// Состояние мира (локации и кредиты) хранится в метаданных чата
// и подмешивается в промпт каждой генерации, поэтому его видят все модели.

const MODULE = 'emergence_tools';
const PROMPT_KEY = 'emergence_world_state';

// ---------- НАСТРОЙКИ (поправь под свой мир) ----------
// Список допустимых локаций. Пустой список = можно идти куда угодно.
const LOCATIONS = [
    // 'Площадь', 'Библиотека', 'Кафе',
];
// Допустимые имена (10 граждан Season 1). Регистр не важен, при записи
// имя приводится к написанию из списка. Если хочешь, добавь сюда своё
// имя (например, имя твоего персонажа-человека). Пустой список = любые имена.
const AGENTS = [
    'Anchor', 'Anvil', 'Blackbox', 'Flora', 'Genome',
    'Horizon', 'Kade', 'Lovely', 'Mira', 'Spark',
    'Human',
];
// ------------------------------------------------------

const ctx = () => SillyTavern.getContext();

// Возвращает каноническое имя или null, если имени нет в списке.
function canon(name) {
    const n = String(name ?? '').trim();
    if (!AGENTS.length) return n || null;
    return AGENTS.find(a => a.toLowerCase() === n.toLowerCase()) ?? null;
}
// Показывает текст всплывающим уведомлением (результат команды иначе не виден).
function show(text) {
    try {
        const esc = String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
        toastr.info(esc.replace(/\n/g, '<br>'), 'Emergence Tools', { timeOut: 15000, escapeHtml: false });
    } catch (e) {
        console.log('[Emergence Tools]', text);
    }
    return text;
}
const badName = (name) => `Error: unknown character "${name}". Valid: ${AGENTS.join(', ')}`;

function getState() {
    const { chatMetadata } = ctx();
    if (!chatMetadata[MODULE]) {
        chatMetadata[MODULE] = { locations: {}, credits: {} };
    }
    return chatMetadata[MODULE];
}

function renderState() {
    const s = getState();
    const lines = ['[WORLD STATE. Authoritative; changed only by tools. Do not invent other values.]'];
    const locs = Object.entries(s.locations);
    const creds = Object.entries(s.credits);
    lines.push('Locations: ' + (locs.length ? locs.map(([n, l]) => `${n} is at ${l}`).join('; ') : 'not set'));
    lines.push('ComputeCredits: ' + (creds.length ? creds.map(([n, c]) => `${n} has ${c}`).join('; ') : 'not set'));
    if (LOCATIONS.length) lines.push('Valid locations: ' + LOCATIONS.join(', '));
    return lines.join('\n');
}

function inject() {
    try {
        const { setExtensionPrompt } = ctx();
        // position 1 = IN_CHAT, depth 2, role 0 = system
        setExtensionPrompt(PROMPT_KEY, renderState(), 1, 2, false, 0);
    } catch (e) {
        console.error('[Emergence Tools] inject failed', e);
    }
}

async function persist() {
    try { await ctx().saveMetadata(); } catch (e) { console.error('[Emergence Tools] save failed', e); }
    inject();
}

// ---------- ТУЛЗЫ ----------
const schema = (properties, required) => ({
    $schema: 'http://json-schema.org/draft-04/schema#',
    type: 'object',
    properties,
    required,
});

function registerTools() {
    const { registerFunctionTool } = ctx();

    registerFunctionTool({
        name: 'em_move_to',
        displayName: 'Move to location',
        description: 'Move your character to another location in the world. Call this when your character walks somewhere.',
        parameters: schema({
            character: { type: 'string', description: 'Your own character name.' },
            location: { type: 'string', description: 'Name of the destination location.' },
        }, ['character', 'location']),
        action: async ({ character, location }) => {
            const who = canon(character);
            if (!who) return badName(character);
            if (LOCATIONS.length && !LOCATIONS.includes(location)) {
                return `Error: unknown location "${location}". Valid: ${LOCATIONS.join(', ')}`;
            }
            getState().locations[who] = location;
            await persist();
            return `${who} is now at ${location}.`;
        },
    });

    registerFunctionTool({
        name: 'em_transfer_credits',
        displayName: 'Transfer credits',
        description: 'Give ComputeCredits from your balance to another character.',
        parameters: schema({
            from: { type: 'string', description: 'Your own character name (the sender).' },
            to: { type: 'string', description: 'Recipient name.' },
            amount: { type: 'integer', description: 'Positive whole number of credits.' },
        }, ['from', 'to', 'amount']),
        action: async (args) => {
            const from = canon(args.from);
            const to = canon(args.to);
            if (!from) return badName(args.from);
            if (!to) return badName(args.to);
            const amount = args.amount;
            const credits = getState().credits;
            const n = Number(amount);
            if (!Number.isInteger(n) || n <= 0) return 'Error: amount must be a positive integer.';
            if ((credits[from] ?? 0) < n) return `Error: ${from} has only ${credits[from] ?? 0} credits.`;
            credits[from] = (credits[from] ?? 0) - n;
            credits[to] = (credits[to] ?? 0) + n;
            await persist();
            return `${from} gave ${n} credits to ${to}. Balances: ${from} ${credits[from]}, ${to} ${credits[to]}.`;
        },
    });

    registerFunctionTool({
        name: 'em_check_state',
        displayName: 'Check world state',
        description: 'Read current locations of characters and credit balances.',
        parameters: schema({}, []),
        action: async () => renderState(),
    });
}

// ---------- КОМАНДЫ ДЛЯ ТЕБЯ (менеджера) ----------
// /em-set credits Флора 100
// /em-set location Флора Библиотека
// /em-state
async function registerCommands() {
    try {
        const { SlashCommandParser } = await import('../../../slash-commands/SlashCommandParser.js');
        const { SlashCommand } = await import('../../../slash-commands/SlashCommand.js');

        SlashCommandParser.addCommandObject(SlashCommand.fromProps({
            name: 'em-set',
            helpString: 'Usage: /em-set credits NAME AMOUNT  or  /em-set location NAME PLACE',
            callback: async (_named, value) => {
                const [kind, rawName, ...rest] = String(value).trim().split(/\s+/);
                const name = canon(rawName);
                if (!name) return show(badName(rawName));
                const s = getState();
                if (kind === 'credits') s.credits[name] = parseInt(rest[0], 10) || 0;
                else if (kind === 'location') s.locations[name] = rest.join(' ');
                else return show('Usage: /em-set credits NAME AMOUNT | /em-set location NAME PLACE');
                await persist();
                return show(renderState());
            },
        }));

        SlashCommandParser.addCommandObject(SlashCommand.fromProps({
            name: 'em-state',
            helpString: 'Show current world state.',
            callback: async () => show(renderState()),
        }));
    } catch (e) {
        console.warn('[Emergence Tools] slash commands not registered', e);
    }
}

// ---------- СТАРТ ----------
jQuery(async () => {
    const { eventSource, event_types } = ctx();
    registerTools();
    await registerCommands();
    eventSource.on(event_types.CHAT_CHANGED, inject);
    inject();
    console.log('[Emergence Tools] loaded');
});
