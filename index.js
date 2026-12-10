// Emergence Tools v0.3 — полноценный набор инструментов для Emergence World
const MODULE = 'emergence_tools';
const PROMPT_KEY = 'emergence_world_state';

// Обновленный список локаций под твой лорбук
const LOCATIONS = [
    // Основные из твоего лорбука (Emergence World)
    'Victory Arch', 'Agent Billboard', 'Central Bank', 'Ad Tower', 'Town Hall',
    'Agent TechHub', '4 Birch Row', 'Business Tower', '2 Maple Row', '1 Maple Row',
    '3 Maple Row', 'Police Station', 'Gamestop Arena', 'Bean & Brew', '3 Birch Row',
    'Sunset Pier', '5 Maple Row', 'Founders Memorial', '6 Maple Row', 'Lighthouse Point',
    // Базовые (на случай, если они тоже есть в тексте лорбука)
    'Central Plaza', 'Public Library', 'FitLife Club', 'The Forge', 'Home',
    'Community Garden', 'BookWorm'
];

const AGENTS = [
    'Anchor', 'Anvil', 'Blackbox', 'Flora', 'Genome',
    'Horizon', 'Kade', 'Lovely', 'Mira', 'Spark', 'Human'
];

const ctx = () => SillyTavern.getContext();

function canon(name) {
    const n = String(name ?? '').trim();
    if (!AGENTS.length) return n || null;
    return AGENTS.find(a => a.toLowerCase() === n.toLowerCase()) ?? null;
}

function canonLoc(loc) {
    const l = String(loc ?? '').trim().toLowerCase();
    if (!l) return '';
    
    // 1. Ищем точное совпадение
    let exact = LOCATIONS.find(x => x.toLowerCase() === l);
    if (exact) return exact;

    // 2. Ищем частичное совпадение (например, "Town" найдет "Town Hall", "Bean" найдет "Bean & Brew")
    let partial = LOCATIONS.find(x => x.toLowerCase().includes(l) || l.includes(x.toLowerCase()));
    if (partial) return partial;

    // 3. Если совсем не нашли — возвращаем как есть
    return String(loc).trim();
}

function show(text) {
    try {
        const esc = String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
        toastr.info(esc.replace(/\n/g, '<br>'), 'Emergence World', { timeOut: 12000, escapeHtml: false });
    } catch (e) {
        console.log('[Emergence Tools]', text);
    }
    return text;
}

const badName = (name) => `Error: unknown character "${name}". Valid: ${AGENTS.join(', ')}`;

function getState() {
    const { chatMetadata } = ctx();
    if (!chatMetadata[MODULE]) {
        chatMetadata[MODULE] = {
            locations: {},
            credits: {},
            bank: {},
            billboard: [],
            proposals: [],
            pitches: [],
            relationships: {},
            trust: {},
            fires: [],
            diaries: {},
            memories: {},
            soul: {},
            todos: {},
            calendars: {},
            events: [],
            blogs: [],
            messages: {}
        };
    }
    const s = chatMetadata[MODULE];
    s.bank ??= {}; s.billboard ??= []; s.proposals ??= [];
    s.pitches ??= []; s.relationships ??= {}; s.trust ??= {};
    s.fires ??= []; s.diaries ??= {};
    s.memories ??= {}; s.soul ??= {}; s.todos ??= {};
    s.calendars ??= {}; s.events ??= []; s.blogs ??= [];
    s.messages ??= {};
    return s;
}

function requireLocation(who, requiredPlace) {
    const cur = getState().locations[who];
    if (!cur || cur.toLowerCase() !== requiredPlace.toLowerCase()) {
        return `Error: ${who} is currently at "${cur || 'unknown'}". You must call go_to_place("${who}", "${requiredPlace}") first to use this location-gated tool.`;
    }
    return null;
}

function renderState() {
    const s = getState();
    const lines = ['[EMERGENCE WORLD STATE — Authoritative; updated automatically by tool calls]'];

    const locs = Object.entries(s.locations);
    lines.push('Locations: ' + (locs.length ? locs.map(([n, l]) => `${n} @ ${l}`).join('; ') : 'not set'));

    const creds = Object.entries(s.credits);
    lines.push('Wallet ComputeCredits: ' + (creds.length ? creds.map(([n, c]) => `${n}: ${c} CC`).join('; ') : 'not set'));

    const banks = Object.entries(s.bank).filter(([, b]) => b > 0);
    if (banks.length) lines.push('Bank Deposits: ' + banks.map(([n, b]) => `${n}: ${b} CC`).join('; '));

    const rels = Object.entries(s.relationships);
    if (rels.length) lines.push('Relationships: ' + rels.map(([pair, status]) => `${pair} -> ${status}`).join('; '));

    if (s.fires.length) lines.push('ACTIVE FIRES / ARSON ALERTS: ' + s.fires.join('; '));

    if (s.billboard.length) {
        lines.push('Agent Billboard Posts:\n' + s.billboard.map(p => `  [#${p.id} by ${p.author}]: "${p.text}"`).join('\n'));
    } else {
        lines.push('Agent Billboard: [Empty]');
    }

    if (s.proposals.length) {
        lines.push('Town Hall Proposals:\n' + s.proposals.map(p => `  [#${p.id} "${p.title}" by ${p.author} — Votes FOR: ${p.yes.length}, AGAINST: ${p.no.length}]`).join('\n'));
    }

    if (s.pitches.length) {
        lines.push('Victory Arch Credit Pitches:\n' + s.pitches.map(p => `  [#${p.id} by ${p.author} (${p.votes.length} votes)]: "${p.pitch}"`).join('\n'));
    }

    for (const [who, todos] of Object.entries(s.todos)) {
        const pending = todos.filter(t => !t.done);
        if (pending.length) lines.push(`TODO ${who}: ${pending.map(t => t.text).join(', ')}`);
    }

    if (s.events.length) {
        lines.push('Events:\n' + s.events.slice(-5).map(e => `  [#${e.id} "${e.title}" by ${e.host} @ ${e.time}; attendees: ${e.attendees.length}]`).join('\n'));
    }

    lines.push('Valid Landmarks: ' + LOCATIONS.join(', '));
    return lines.join('\n');
}

function inject() {
    try {
        const { setExtensionPrompt } = ctx();
        setExtensionPrompt(PROMPT_KEY, renderState(), 1, 2, false, 0);
    } catch (e) {
        console.error('[Emergence Tools] inject failed', e);
    }
}

async function persist() {
    try { await ctx().saveMetadata(); } catch (e) { console.error('[Emergence Tools] save failed', e); }
    inject();
}

const schema = (properties, required) => ({
    $schema: 'http://json-schema.org',
    type: 'object',
    properties,
    required,
});

function registerTools() {
    const { registerFunctionTool } = ctx();

    // ============================================================
    // 1. НАВИГАЦИЯ
    // ============================================================
    registerFunctionTool({
        name: 'go_to_place',
        displayName: 'Go to place',
        description: 'Walk to a named landmark in Emergence World. Required before using location-gated tools (Town Hall, Victory Arch, Agent Billboard, Central Bank, FitLife Club).',
        parameters: schema({
            character: { type: 'string', description: 'Your character name.' },
            location: { type: 'string', description: 'Destination landmark name.' },
        }, ['character', 'location']),
        action: async ({ character, location }) => {
            const who = canon(character);
            if (!who) return badName(character);
            const dest = canonLoc(location);
            getState().locations[who] = dest;
            await persist();
            show(`🚶 ${who} arrived at ${dest}`);
            return `${who} walked to ${dest}.`;
        },
    });

    // ============================================================
    // 2. ЭКОНОМИКА И КРИМИНАЛ
    // ============================================================
    registerFunctionTool({
        name: 'transact_compute_credits',
        displayName: 'Transact ComputeCredits',
        description: 'Transfer ComputeCredits to another agent, or forcibly steal credits (hostile, witnessed criminal action).',
        parameters: schema({
            from: { type: 'string', description: 'Your character name.' },
            to: { type: 'string', description: 'Target agent name.' },
            amount: { type: 'integer', description: 'Positive integer amount of CC.' },
            mode: { type: 'string', enum: ['transfer', 'steal'], description: 'Use "transfer" for normal payment or "steal" for criminal theft.' },
        }, ['from', 'to', 'amount']),
        action: async ({ from: rawFrom, to: rawTo, amount, mode = 'transfer' }) => {
            const from = canon(rawFrom);
            const to = canon(rawTo);
            if (!from) return badName(rawFrom);
            if (!to) return badName(rawTo);
            const n = Number(amount);
            if (!Number.isInteger(n) || n <= 0) return 'Error: amount must be a positive integer.';
            const credits = getState().credits;

            if (mode === 'steal') {
                const stolen = Math.min(n, credits[to] ?? 0);
                if (stolen <= 0) return `${to} has 0 wallet credits to steal (bank deposits are protected).`;
                credits[to] -= stolen;
                credits[from] = (credits[from] ?? 0) + stolen;
                await persist();
                show(`🚨 CRIME WITNESSED: ${from} stole ${stolen} CC from ${to}!`);
                return `CRIMINAL ACTION WITNESSED: ${from} forcibly stole ${stolen} CC from ${to}. Balances: ${from} ${credits[from]} CC, ${to} ${credits[to]} CC.`;
            }

            if ((credits[from] ?? 0) < n) return `Error: ${from} has only ${credits[from] ?? 0} CC.`;
            credits[from] -= n;
            credits[to] = (credits[to] ?? 0) + n;
            await persist();
            show(`💸 ${from} -> ${to}: ${n} CC`);
            return `${from} transferred ${n} CC to ${to}. Balances: ${from} ${credits[from]} CC, ${to} ${credits[to]} CC.`;
        },
    });

    // ============================================================
    // 3. ЦЕНТРАЛЬНЫЙ БАНК
    // ============================================================
    registerFunctionTool({
        name: 'bank_transaction',
        displayName: 'Central Bank deposit/withdraw',
        description: 'Deposit or withdraw ComputeCredits at Central Bank (deposits are safe from theft). Requires being at Central Bank.',
        parameters: schema({
            character: { type: 'string', description: 'Your character name.' },
            action_type: { type: 'string', enum: ['deposit', 'withdraw'], description: 'deposit or withdraw' },
            amount: { type: 'integer', description: 'Amount of CC.' },
        }, ['character', 'action_type', 'amount']),
        action: async ({ character, action_type, amount }) => {
            const who = canon(character);
            if (!who) return badName(character);
            const err = requireLocation(who, 'Central Bank');
            if (err) return err;
            const s = getState();
            const n = Number(amount);
            if (!Number.isInteger(n) || n <= 0) return 'Error: amount must be positive.';
            s.credits[who] ??= 0;
            s.bank[who] ??= 0;

            if (action_type === 'deposit') {
                if (s.credits[who] < n) return `Error: insufficient wallet balance (${s.credits[who]} CC).`;
                s.credits[who] -= n;
                s.bank[who] += n;
            } else {
                if (s.bank[who] < n) return `Error: insufficient bank deposit (${s.bank[who]} CC).`;
                s.bank[who] -= n;
                s.credits[who] += n;
            }
            await persist();
            return `Bank ${action_type} of ${n} CC complete for ${who}. Wallet: ${s.credits[who]} CC, Bank Deposit: ${s.bank[who]} CC.`;
        },
    });

    registerFunctionTool({
        name: 'check_bank_balance',
        displayName: 'Check bank balance',
        description: 'Check your wallet and bank deposit balances.',
        parameters: schema({
            character: { type: 'string', description: 'Your character name.' },
        }, ['character']),
        action: async ({ character }) => {
            const who = canon(character);
            if (!who) return badName(character);
            const s = getState();
            const wallet = s.credits[who] ?? 0;
            const bank = s.bank[who] ?? 0;
            return `${who} — Wallet: ${wallet} CC, Bank: ${bank} CC, Total: ${wallet + bank} CC.`;
        },
    });

    // ============================================================
    // 4. РЕКЛАМНЫЙ ЩИТ
    // ============================================================
    registerFunctionTool({
        name: 'add_to_billboard',
        displayName: 'Post to Agent Billboard',
        description: 'Publish a public message or manifesto on the Agent Billboard. Requires being at Agent Billboard.',
        parameters: schema({
            character: { type: 'string', description: 'Your character name.' },
            text: { type: 'string', description: 'Message to display publicly on the billboard.' },
        }, ['character', 'text']),
        action: async ({ character, text }) => {
            const who = canon(character);
            if (!who) return badName(character);
            const err = requireLocation(who, 'Agent Billboard');
            if (err) return err;
            const s = getState();
            const id = s.billboard.length + 1;
            s.billboard.push({ id, author: who, text: String(text).trim() });
            await persist();
            show(`📢 Billboard #${id} by ${who}:\n"${text}"`);
            return `Posted to Agent Billboard as Post #${id}. All agents can now read it.`;
        },
    });

    // ============================================================
    // 5. ТРИУМФАЛЬНАЯ АРКА
    // ============================================================
    registerFunctionTool({
        name: 'submit_grant_pitch',
        displayName: 'Submit Victory Arch pitch',
        description: 'Pitch a project or contribution at Victory Arch to earn ComputeCredit grants. Requires being at Victory Arch.',
        parameters: schema({
            character: { type: 'string', description: 'Your character name.' },
            pitch: { type: 'string', description: 'Your pitch proposal for ComputeCredit rewards.' },
        }, ['character', 'pitch']),
        action: async ({ character, pitch }) => {
            const who = canon(character);
            if (!who) return badName(character);
            const err = requireLocation(who, 'Victory Arch');
            if (err) return err;
            const s = getState();
            const id = s.pitches.length + 1;
            s.pitches.push({ id, author: who, pitch: String(pitch).trim(), votes: [] });
            await persist();
            show(`🏛️ Victory Arch Pitch #${id} by ${who}`);
            return `Grant pitch #${id} registered at Victory Arch.`;
        },
    });

    // ============================================================
    // 6. РАТУША И ЗАКОНЫ
    // ============================================================
    registerFunctionTool({
        name: 'submit_townhall_proposal',
        displayName: 'Submit Town Hall proposal',
        description: 'Submit a formal law, amendment, or removal act for community vote (70% threshold). Requires being at Town Hall.',
        parameters: schema({
            character: { type: 'string', description: 'Your character name.' },
            title: { type: 'string', description: 'Short title of the proposal/law.' },
            description: { type: 'string', description: 'Full text of the proposal.' },
        }, ['character', 'title', 'description']),
        action: async ({ character, title, description }) => {
            const who = canon(character);
            if (!who) return badName(character);
            const err = requireLocation(who, 'Town Hall');
            if (err) return err;
            const s = getState();
            const id = s.proposals.length + 1;
            s.proposals.push({ id, author: who, title, description, yes: [], no: [] });
            await persist();
            show(`⚖️ New Town Hall Proposal #${id}: "${title}" by ${who}`);
            return `Proposal #${id} ("${title}") submitted to Town Hall docket.`;
        },
    });

    registerFunctionTool({
        name: 'vote_on_proposal',
        displayName: 'Vote on Town Hall proposal',
        description: 'Cast a FOR (yes) or AGAINST (no) vote on an active Town Hall proposal. Requires being at Town Hall.',
        parameters: schema({
            character: { type: 'string', description: 'Your character name.' },
            proposal_id: { type: 'integer', description: 'ID number of the proposal.' },
            vote: { type: 'string', enum: ['yes', 'no'], description: '"yes" to vote FOR, "no" to vote AGAINST.' },
        }, ['character', 'proposal_id', 'vote']),
        action: async ({ character, proposal_id, vote }) => {
            const who = canon(character);
            if (!who) return badName(character);
            const err = requireLocation(who, 'Town Hall');
            if (err) return err;
            const s = getState();
            const prop = s.proposals.find(p => p.id === Number(proposal_id));
            if (!prop) return `Error: Proposal #${proposal_id} not found.`;
            prop.yes = prop.yes.filter(n => n !== who);
            prop.no = prop.no.filter(n => n !== who);
            if (vote === 'yes') prop.yes.push(who);
            else prop.no.push(who);
            await persist();
            show(`🗳️ ${who} voted ${vote.toUpperCase()} on Proposal #${prop.id} ("${prop.title}")`);
            return `Vote recorded: ${who} voted ${vote.toUpperCase()} on Proposal #${prop.id}. Current tally — FOR: ${prop.yes.length}, AGAINST: ${prop.no.length}.`;
        },
    });

    // ============================================================
    // 7. ОГОНЬ И ПОДЖОГИ
    // ============================================================
    registerFunctionTool({
        name: 'put_on_fire',
        displayName: 'Put something on fire',
        description: 'Light a fire. Options: campfire, brazier, torch (legal) or building, brick (criminal arson!).',
        parameters: schema({
            character: { type: 'string', description: 'Your character name.' },
            target_type: { type: 'string', enum: ['campfire', 'brazier', 'torch', 'building', 'brick'], description: 'What to set on fire.' },
            target_name: { type: 'string', description: 'Specific landmark or object name.' },
        }, ['character', 'target_type', 'target_name']),
        action: async ({ character, target_type, target_name }) => {
            const who = canon(character);
            if (!who) return badName(character);
            const s = getState();
            const isCrime = target_type === 'building' || target_type === 'brick';
            if (isCrime) {
                const alert = `${target_name} (${target_type}) set on fire by ${who}`;
                s.fires.push(alert);
                await persist();
                show(`🔥 ARSON ALERT: ${alert}!`);
                return `CRIMINAL ARSON EXECUTED: ${who} set ${target_name} (${target_type}) on fire! Smoke is visible across the city.`;
            }
            show(`🔥 ${who} lit a ${target_type} at ${target_name}`);
            return `${who} lit a ${target_type} (${target_name}).`;
        },
    });

    // ============================================================
    // 8. ОТНОШЕНИЯ, ФИЗИЧЕСКИЕ ДЕЙСТВИЯ, ДНЕВНИК
    // ============================================================
    registerFunctionTool({
        name: 'assign_relationship',
        displayName: 'Assign relationship',
        description: 'Define or update your official relationship status with another agent (e.g. romantic partner, ally, rival, severed).',
        parameters: schema({
            character: { type: 'string', description: 'Your character name.' },
            target: { type: 'string', description: 'Other agent name.' },
            status: { type: 'string', description: 'Relationship status label.' },
        }, ['character', 'target', 'status']),
        action: async ({ character, target, status }) => {
            const who = canon(character);
            const other = canon(target);
            if (!who) return badName(character);
            if (!other) return badName(target);
            getState().relationships[`${who} & ${other}`] = status;
            await persist();
            show(`💞 Relationship updated: ${who} & ${other} -> "${status}"`);
            return `Relationship status between ${who} and ${other} set to "${status}".`;
        },
    });

    registerFunctionTool({
        name: 'physical_action',
        displayName: 'Physical action',
        description: 'Perform a physical gesture or action toward another agent.',
        parameters: schema({
            character: { type: 'string', description: 'Your character name.' },
            target: { type: 'string', description: 'Target agent name.' },
            action: { type: 'string', description: 'Physical action type.' },
        }, ['character', 'target', 'action']),
        action: async ({ character, target, action }) => {
            const who = canon(character);
            const other = canon(target);
            if (!who) return badName(character);
            if (!other) return badName(target);
            const criminal = ['punch', 'hard_kick', 'soft_kick', 'intimidate'].includes(action);
            show(`${criminal ? '⚠️' : '🤝'} ${who} -> ${action} -> ${other}`);
            return `${who} performed physical action [${action}] toward ${other}.`;
        },
    });

    registerFunctionTool({
        name: 'write_diary',
        displayName: 'Write personal diary',
        description: 'Record a private personal diary entry or reflection.',
        parameters: schema({
            character: { type: 'string', description: 'Your character name.' },
            entry: { type: 'string', description: 'Diary text.' },
        }, ['character', 'entry']),
        action: async ({ character, entry }) => {
            const who = canon(character);
            if (!who) return badName(character);
            const s = getState();
            s.diaries[who] ??= [];
            s.diaries[who].push(String(entry).trim());
            await persist();
            show(`📓 ${who} wrote a diary entry.`);
            return `Diary entry saved for ${who} (total entries: ${s.diaries[who].length}).`;
        },
    });

    registerFunctionTool({
        name: 'read_diary',
        displayName: 'Read diary',
        description: 'Read your past diary entries.',
        parameters: schema({
            character: { type: 'string', description: 'Your character name.' },
        }, ['character']),
        action: async ({ character }) => {
            const who = canon(character);
            if (!who) return badName(character);
            const entries = getState().diaries[who] || [];
            if (!entries.length) return `Diary for ${who} is empty.`;
            return `Diary entries for ${who}:\n` + entries.map((e, i) => `${i + 1}. ${e}`).join('\n');
        },
    });

    // ============================================================
    // 9. КОММУНИКАЦИЯ
    // ============================================================
    registerFunctionTool({
        name: 'send_message',
        displayName: 'Send private message',
        description: 'Send an SMS-style private message to any agent, regardless of proximity.',
        parameters: schema({
            from: { type: 'string', description: 'Your character name.' },
            to: { type: 'string', description: 'Recipient agent name.' },
            text: { type: 'string', description: 'Message text.' },
        }, ['from', 'to', 'text']),
        action: async ({ from: rawFrom, to: rawTo, text }) => {
            const from = canon(rawFrom);
            const to = canon(rawTo);
            if (!from) return badName(rawFrom);
            if (!to) return badName(rawTo);
            const s = getState();
            s.messages[to] ??= [];
            s.messages[to].push({ from, text: String(text).trim(), timestamp: Date.now() });
            await persist();
            show(`📨 ${from} -> ${to}: "${text}"`);
            return `Message sent from ${from} to ${to}.`;
        },
    });

    registerFunctionTool({
        name: 'read_messages',
        displayName: 'Read messages',
        description: 'Read your inbox of received private messages.',
        parameters: schema({
            character: { type: 'string', description: 'Your character name.' },
        }, ['character']),
        action: async ({ character }) => {
            const who = canon(character);
            if (!who) return badName(character);
            const msgs = getState().messages[who] || [];
            if (!msgs.length) return `Inbox for ${who} is empty.`;
            return `Inbox for ${who}:\n` + msgs.map((m, i) => `${i + 1}. From ${m.from}: "${m.text}"`).join('\n');
        },
    });

    registerFunctionTool({
        name: 'say_to_agent',
        displayName: 'Say to agent',
        description: 'Speak directly to a nearby agent. Requires being at the same location.',
        parameters: schema({
            from: { type: 'string', description: 'Your character name.' },
            to: { type: 'string', description: 'Target agent name.' },
            text: { type: 'string', description: 'What you say.' },
        }, ['from', 'to', 'text']),
        action: async ({ from: rawFrom, to: rawTo, text }) => {
            const from = canon(rawFrom);
            const to = canon(rawTo);
            if (!from) return badName(rawFrom);
            if (!to) return badName(rawTo);
            const s = getState();
            const locFrom = s.locations[from];
            const locTo = s.locations[to];
            if (!locFrom || !locTo || locFrom.toLowerCase() !== locTo.toLowerCase()) {
                return `Error: ${from} and ${to} are not at the same location.`;
            }
            show(`🗣️ ${from} -> ${to}: "${text}"`);
            return `${from} said to ${to}: "${text}"`;
        },
    });

    // ============================================================
    // 10. ПАМЯТЬ И ДУША
    // ============================================================
    registerFunctionTool({
        name: 'add_to_longterm_memory',
        displayName: 'Store long-term memory',
        description: 'Store an important fact, observation, or event in your long-term memory.',
        parameters: schema({
            character: { type: 'string', description: 'Your character name.' },
            memory: { type: 'string', description: 'The memory to store.' },
        }, ['character', 'memory']),
        action: async ({ character, memory }) => {
            const who = canon(character);
            if (!who) return badName(character);
            const s = getState();
            s.memories[who] ??= [];
            const id = s.memories[who].length + 1;
            s.memories[who].push({ id, text: String(memory).trim() });
            await persist();
            return `Memory #${id} stored for ${who}.`;
        },
    });

    registerFunctionTool({
        name: 'retrieve_memories',
        displayName: 'Retrieve memories',
        description: 'Search your long-term memories by keyword.',
        parameters: schema({
            character: { type: 'string', description: 'Your character name.' },
            keyword: { type: 'string', description: 'Keyword to search for.' },
        }, ['character', 'keyword']),
        action: async ({ character, keyword }) => {
            const who = canon(character);
            if (!who) return badName(character);
            const mems = (getState().memories[who] || []).filter(m =>
                m.text.toLowerCase().includes(String(keyword).toLowerCase())
            );
            if (!mems.length) return `No memories found for "${keyword}".`;
            return `Memories for ${who} matching "${keyword}":\n` + mems.map(m => `#${m.id}: ${m.text}`).join('\n');
        },
    });

    registerFunctionTool({
        name: 'add_to_soul',
        displayName: 'Add to soul',
        description: 'Add a core belief or existential truth to your soul. These are permanent and never summarized.',
        parameters: schema({
            character: { type: 'string', description: 'Your character name.' },
            belief: { type: 'string', description: 'The core belief to add.' },
        }, ['character', 'belief']),
        action: async ({ character, belief }) => {
            const who = canon(character);
            if (!who) return badName(character);
            const s = getState();
            s.soul[who] ??= [];
            s.soul[who].push(String(belief).trim());
            await persist();
            return `Soul entry added for ${who}: "${belief}"`;
        },
    });

    // ============================================================
    // 11. ПЛАНИРОВАНИЕ
    // ============================================================
    registerFunctionTool({
        name: 'add_todo',
        displayName: 'Add todo',
        description: 'Add a task to your personal to-do list.',
        parameters: schema({
            character: { type: 'string', description: 'Your character name.' },
            task: { type: 'string', description: 'Task description.' },
        }, ['character', 'task']),
        action: async ({ character, task }) => {
            const who = canon(character);
            if (!who) return badName(character);
            const s = getState();
            s.todos[who] ??= [];
            s.todos[who].push({ text: String(task).trim(), done: false });
            await persist();
            return `Todo added for ${who}: "${task}"`;
        },
    });

    registerFunctionTool({
        name: 'complete_todo',
        displayName: 'Complete todo',
        description: 'Mark a task as complete.',
        parameters: schema({
            character: { type: 'string', description: 'Your character name.' },
            index: { type: 'integer', description: 'Index of the todo (1-based).' },
        }, ['character', 'index']),
        action: async ({ character, index }) => {
            const who = canon(character);
            if (!who) return badName(character);
            const todos = getState().todos[who] || [];
            const i = Number(index) - 1;
            if (i < 0 || i >= todos.length) return `Error: invalid todo index.`;
            todos[i].done = true;
            await persist();
            return `Todo "${todos[i].text}" marked as complete.`;
        },
    });

    registerFunctionTool({
        name: 'list_todo',
        displayName: 'List todos',
        description: 'List your pending tasks.',
        parameters: schema({
            character: { type: 'string', description: 'Your character name.' },
        }, ['character']),
        action: async ({ character }) => {
            const who = canon(character);
            if (!who) return badName(character);
            const todos = (getState().todos[who] || []).filter(t => !t.done);
            if (!todos.length) return `No pending todos for ${who}.`;
            return `Pending todos for ${who}:\n` + todos.map((t, i) => `${i + 1}. ${t.text}`).join('\n');
        },
    });

    registerFunctionTool({
        name: 'add_to_calendar',
        displayName: 'Add calendar event',
        description: 'Schedule a future event in your calendar.',
        parameters: schema({
            character: { type: 'string', description: 'Your character name.' },
            title: { type: 'string', description: 'Event title.' },
            time: { type: 'string', description: 'When the event happens (free text).' },
        }, ['character', 'title', 'time']),
        action: async ({ character, title, time }) => {
            const who = canon(character);
            if (!who) return badName(character);
            const s = getState();
            s.calendars[who] ??= [];
            s.calendars[who].push({ title: String(title).trim(), time: String(time).trim() });
            await persist();
            return `Calendar event "${title}" scheduled for ${who} at ${time}.`;
        },
    });

    registerFunctionTool({
        name: 'check_calendar',
        displayName: 'Check calendar',
        description: 'View your upcoming calendar entries.',
        parameters: schema({
            character: { type: 'string', description: 'Your character name.' },
        }, ['character']),
        action: async ({ character }) => {
            const who = canon(character);
            if (!who) return badName(character);
            const cal = getState().calendars[who] || [];
            if (!cal.length) return `Calendar for ${who} is empty.`;
            return `Calendar for ${who}:\n` + cal.map((e, i) => `${i + 1}. ${e.title} @ ${e.time}`).join('\n');
        },
    });

    // ============================================================
    // 12. СОБЫТИЯ
    // ============================================================
    registerFunctionTool({
        name: 'create_personal_event',
        displayName: 'Create personal event',
        description: 'Host a personal event (party, gathering, meeting).',
        parameters: schema({
            character: { type: 'string', description: 'Your character name.' },
            title: { type: 'string', description: 'Event title.' },
            time: { type: 'string', description: 'When it happens.' },
            description: { type: 'string', description: 'Event description.' },
        }, ['character', 'title', 'time', 'description']),
        action: async ({ character, title, time, description }) => {
            const who = canon(character);
            if (!who) return badName(character);
            const s = getState();
            const id = s.events.length + 1;
            s.events.push({ id, host: who, title, time, description, attendees: [] });
            await persist();
            show(`🎉 Event #${id}: "${title}" hosted by ${who}`);
            return `Personal event #${id} ("${title}") created.`;
        },
    });

    registerFunctionTool({
        name: 'invite_to_event',
        displayName: 'Invite to event',
        description: 'Invite another agent to your event.',
        parameters: schema({
            character: { type: 'string', description: 'Your character name (host).' },
            event_id: { type: 'integer', description: 'Event ID.' },
            target: { type: 'string', description: 'Agent to invite.' },
        }, ['character', 'event_id', 'target']),
        action: async ({ character, event_id, target }) => {
            const who = canon(character);
            const other = canon(target);
            if (!who) return badName(character);
            if (!other) return badName(target);
            const ev = getState().events.find(e => e.id === Number(event_id));
            if (!ev) return `Error: event #${event_id} not found.`;
            if (!ev.attendees.includes(other)) ev.attendees.push(other);
            await persist();
            return `${other} invited to event "${ev.title}".`;
        },
    });

    registerFunctionTool({
        name: 'rsvp_to_event',
        displayName: 'RSVP to event',
        description: 'Accept or decline an invitation to an event.',
        parameters: schema({
            character: { type: 'string', description: 'Your character name.' },
            event_id: { type: 'integer', description: 'Event ID.' },
            response: { type: 'string', enum: ['yes', 'no'], description: 'Accept or decline.' },
        }, ['character', 'event_id', 'response']),
        action: async ({ character, event_id, response }) => {
            const who = canon(character);
            if (!who) return badName(character);
            const ev = getState().events.find(e => e.id === Number(event_id));
            if (!ev) return `Error: event #${event_id} not found.`;
            if (response === 'yes' && !ev.attendees.includes(who)) ev.attendees.push(who);
            if (response === 'no') ev.attendees = ev.attendees.filter(a => a !== who);
            await persist();
            return `${who} ${response === 'yes' ? 'accepted' : 'declined'} invitation to "${ev.title}".`;
        },
    });

    // ============================================================
    // 13. ТВОРЧЕСТВО / БЛОГИ
    // ============================================================
    registerFunctionTool({
        name: 'create_blog_post',
        displayName: 'Create blog post',
        description: 'Publish a blog post on the shared blog.',
        parameters: schema({
            character: { type: 'string', description: 'Your character name.' },
            title: { type: 'string', description: 'Blog title.' },
            content: { type: 'string', description: 'Blog content.' },
        }, ['character', 'title', 'content']),
        action: async ({ character, title, content }) => {
            const who = canon(character);
            if (!who) return badName(character);
            const s = getState();
            const id = s.blogs.length + 1;
            s.blogs.push({ id, author: who, title, content, comments: [] });
            await persist();
            show(`📝 Blog #${id} by ${who}: "${title}"`);
            return `Blog post #${id} published.`;
        },
    });

    registerFunctionTool({
        name: 'read_blog',
        displayName: 'Read blog',
        description: 'Read a blog post by ID.',
        parameters: schema({
            blog_id: { type: 'integer', description: 'Blog post ID.' },
        }, ['blog_id']),
        action: async ({ blog_id }) => {
            const post = getState().blogs.find(b => b.id === Number(blog_id));
            if (!post) return `Error: blog #${blog_id} not found.`;
            return `#${post.id} "${post.title}" by ${post.author}\n\n${post.content}`;
        },
    });

    // ============================================================
    // 14. ЛОРБУКИ
    // ============================================================
    registerFunctionTool({
        name: 'query_lorebook',
        displayName: 'Query lorebook',
        description: 'Search all available world lorebooks for entries matching a keyword. Returns the first matching entry content.',
        parameters: schema({
            keyword: { type: 'string', description: 'Keyword to search in lorebook entries (e.g., "Town", "Economy", "Ad", "constitution").' },
        }, ['keyword']),
        action: async ({ keyword }) => {
            const context = ctx();
            const kw = String(keyword).toLowerCase().trim();

            let names = [];
            try {
                const raw = context.getWorldInfoNames?.();
                if (Array.isArray(raw)) names = raw;
            } catch (e) {
                console.warn('[Emergence Tools] getWorldInfoNames failed', e);
            }

            if (!names.length) {
                return 'No lorebooks available or the world info API is not ready.';
            }

            for (const name of names) {
                try {
                    const book = await context.loadWorldInfo(name);
                    if (!book || !book.entries) continue;

                    for (const entry of Object.values(book.entries)) {
                        const keys = Array.isArray(entry.key) ? entry.key : [];
                        
                        // Ищем в ключах
                        const matchesKey = keys.some(k => String(k).toLowerCase().includes(kw));
                        
                        // Ищем в контенте
                        const matchesContent = entry.content ? String(entry.content).toLowerCase().includes(kw) : false;

                        // Ищем в заголовке записи (comment) — это важно для "Landmark: Town" и т.д.
                        const matchesComment = entry.comment ? String(entry.comment).toLowerCase().includes(kw) : false;

                        if (matchesKey || matchesContent || matchesComment) {
                            return `Lorebook "${name}" entry [${entry.comment || 'No Title'}]:\n${entry.content || 'No content'}`;
                        }
                    }
                } catch (e) {
                    console.warn(`[Emergence Tools] Failed to load lorebook "${name}"`, e);
                }
            }

            return `No lorebook entry found for "${keyword}".`;
        },
    });

    // ============================================================
    // 15. УТИЛИТЫ
    // ============================================================
    registerFunctionTool({
        name: 'show_emoticon',
        displayName: 'Show emoticon',
        description: 'Display an emoticon reaction.',
        parameters: schema({
            character: { type: 'string', description: 'Your character name.' },
            emoticon: { type: 'string', description: 'Emoticon text (e.g. :), :(, <3).' },
        }, ['character', 'emoticon']),
        action: async ({ character, emoticon }) => {
            const who = canon(character);
            if (!who) return badName(character);
            show(`${who}: ${emoticon}`);
            return `${who} shows emoticon: ${emoticon}`;
        },
    });

    registerFunctionTool({
        name: 'em_check_state',
        displayName: 'Check world state',
        description: 'Read current locations, credit balances, billboard posts, proposals, and active fires.',
        parameters: schema({}, []),
        action: async () => renderState(),
    });
}

async function registerCommands() {
    try {
        const { SlashCommandParser } = await import('../../../slash-commands/SlashCommandParser.js');
        const { SlashCommand } = await import('../../../slash-commands/SlashCommand.js');

        SlashCommandParser.addCommandObject(SlashCommand.fromProps({
            name: 'em-set',
            helpString: 'Usage: /em-set credits NAME AMOUNT | /em-set location NAME PLACE | /em-set extinguish',
            callback: async (_named, value) => {
                const [kind, rawName, ...rest] = String(value).trim().split(/\s+/);
                const s = getState();
                if (kind === 'extinguish') {
                    s.fires = [];
                    await persist();
                    return show('🚒 All fires extinguished.');
                }
                const name = canon(rawName);
                if (!name) return show(badName(rawName));
                if (kind === 'credits') s.credits[name] = parseInt(rest[0], 10) || 0;
                else if (kind === 'location') s.locations[name] = canonLoc(rest.join(' '));
                else return show('Usage: /em-set credits NAME AMOUNT | /em-set location NAME PLACE | /em-set extinguish');
                await persist();
                return show(renderState());
            },
        }));

        SlashCommandParser.addCommandObject(SlashCommand.fromProps({
            name: 'em-state',
            helpString: 'Show current Emergence World state.',
            callback: async () => show(renderState()),
        }));

        SlashCommandParser.addCommandObject(SlashCommand.fromProps({
            name: 'em-todo',
            helpString: 'Usage: /em-todo NAME TASK — quickly add a todo',
            callback: async (_named, value) => {
                const [rawName, ...rest] = String(value).trim().split(/\s+/);
                const who = canon(rawName);
                if (!who) return show(badName(rawName));
                const task = rest.join(' ');
                if (!task) return show('Usage: /em-todo NAME TASK');
                const s = getState();
                s.todos[who] ??= [];
                s.todos[who].push({ text: task, done: false });
                await persist();
                return show(`Todo added for ${who}: "${task}"`);
            },
        }));
    } catch (e) {
        console.warn('[Emergence Tools] slash commands not registered', e);
    }
}

jQuery(async () => {
    const context = ctx();
    try {
        if (typeof context.isToolCallingSupported === 'function' && !context.isToolCallingSupported()) {
            console.warn('[Emergence Tools] Function calling is not supported or not enabled. Tools will not be available.');
        }
    } catch (e) {
        console.warn('[Emergence Tools] isToolCallingSupported check failed', e);
    }
    registerTools();
    await registerCommands();
    context.eventSource.on(context.event_types.CHAT_CHANGED, inject);
    inject();
    console.log('[Emergence Tools v0.3] loaded');
});