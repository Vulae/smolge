<script lang="ts">
    import type { ConsoleFormattableData, ConsoleMessage } from './sandbox/consoleProxy';

    type Message = ConsoleMessage & {
        id: number;
        time: Date;
    };

    let idCounter = 0;

    let logs: Message[] = $state([]);

    let collapsedGroups: Record<number, boolean> = $state({});

    export const push = (_log: ConsoleMessage): void => {
        const log = {
            ..._log,
            id: idCounter++,
            time: new Date()
        };
        if (log.type == 'clear') {
            logs = [];
            collapsedGroups = {};
        }
        if (log.type == 'group' && log.collapsed) {
            collapsedGroups[log.id] = true;
        }
        logs.push(log);
    };

    type MessageTree =
        | (Message & { type: 'group'; children: MessageTree[] })
        | Exclude<Message, { type: 'group' | 'groupend' }>;

    function makeTree(logs: Message[]): MessageTree[] {
        const root: MessageTree[] = [];
        let stack: MessageTree[][] = [root];

        for (const log of logs) {
            if (log.type == 'group') {
                const children: MessageTree[] = [];
                stack.at(-1)!.push({ ...log, children });
                stack.push(children);
            } else if (log.type == 'groupend') {
                if (stack.length > 1) {
                    stack.pop();
                }
            } else {
                stack.at(-1)!.push({ ...log });
            }
        }

        return root;
    }

    // TODO: Make this not bad.
    function lenOfValue(value: any): number {
        if (value instanceof Set) {
            return value.values().reduce((acc, item) => acc + lenOfValue(item), 0);
        }
        if (value instanceof Map) {
            return value
                .entries()
                .reduce((acc, [key, item]) => acc + +lenOfValue(key) + lenOfValue(item), 0);
        }
        try {
            return JSON.stringify(value, undefined).length;
        } catch (_) {
            return Infinity;
        }
    }

    function isSmallValue(value: any): boolean {
        return lenOfValue(value) <= 64;
    }

    function skipButtonPressIfTextSelect(button: HTMLButtonElement): boolean {
        const selection = window.getSelection();
        return (
            selection !== null && selection.type == 'Range' && selection.containsNode(button, true)
        );
    }

    let tree = $derived(makeTree(logs));
</script>

{#snippet displayValue(value: any, root: boolean = false)}
    {#if typeof value == 'string'}
        {#if !root}
            <span class="wrap-break-word whitespace-pre-wrap text-purple-400">
                {JSON.stringify(value)}
            </span>
        {:else if value.length == 0}
            <span class="text-zinc-400 italic">{'<empty string>'}</span>
        {:else}
            <span class="wrap-break-word whitespace-pre-wrap">{value}</span>
        {/if}
    {:else if typeof value == 'number'}
        <span class="text-green-400">{value}</span>
    {:else if typeof value == 'bigint'}
        <span class="text-green-400">{value}n</span>
    {:else if typeof value == 'boolean' || value === undefined || value === null}
        <span class="text-blue-400">{String(value)}</span>
    {:else if typeof value == 'function'}
        {let expanded = $state(false)}
        <button
            class="inline cursor-pointer select-text"
            onclick={(ev) => {
                if (skipButtonPressIfTextSelect(ev.currentTarget)) return;
                expanded = !expanded;
            }}
        >
            <span class="text-orange-400">
                {#if !expanded}
                    <!-- FIXME: Dots for variadic functions. -->
                    {const dots = $derived(value.length > 0 ? '...' : '')}
                    {`${value.name.length > 0 ? `function ${value.name}(${dots})` : `(${dots}) =>`} { ... }`}
                {:else}
                    {String(value)}
                {/if}
            </span>
        </button>
    {:else if typeof value == 'symbol'}
        <span class="text-purple-400">{String(value)}</span>
    {:else if Error.isError(value)}
        <span class="text-red-400">{String(value)}</span>
    {:else if Array.isArray(value)}
        {#if isSmallValue(value)}
            <span class="text-orange-400">{`Array(${value.length}) [`}</span>
            {#each value as item, i (i)}
                {#if i > 0}{', '}{/if}
                {@render displayValue(item)}
            {/each}
            <span class="text-orange-400">{']'}</span>
        {:else}
            {let expanded = $state(false)}
            {#snippet button(text: string)}
                <button
                    class="inline cursor-pointer select-text"
                    onclick={(ev) => {
                        if (skipButtonPressIfTextSelect(ev.currentTarget)) return;
                        expanded = !expanded;
                    }}
                >
                    <span class="text-orange-400">{text}</span>
                </button>
            {/snippet}
            {@render button(
                expanded ? `Array(${value.length}) [` : `Array(${value.length}) [ ... ]`
            )}
            {#if expanded}
                <ol class="pl-4">
                    {#each value as item, i (i)}
                        <li>
                            {i}:
                            {@render displayValue(item)}
                        </li>
                    {/each}
                </ol>
                {@render button(']')}
            {/if}
        {/if}
    {:else if value instanceof Set}
        {#if isSmallValue(value)}
            <span class="text-orange-400">{`Set(${value.size}) {`}</span>
            {#each value.values() as item, i (i)}
                {#if i > 0}{', '}{/if}
                {@render displayValue(item)}
            {/each}
            <span class="text-orange-400">{'}'}</span>
        {:else}
            {let expanded = $state(false)}
            {#snippet button(text: string)}
                <button
                    class="inline cursor-pointer select-text"
                    onclick={(ev) => {
                        if (skipButtonPressIfTextSelect(ev.currentTarget)) return;
                        expanded = !expanded;
                    }}
                >
                    <span class="text-orange-400">{text}</span>
                </button>
            {/snippet}
            {@render button(expanded ? `Set(${value.size}) {` : `Set(${value.size}) { ... }`)}
            {#if expanded}
                <ul class="pl-4">
                    {#each value as item, i (i)}
                        <li>
                            {@render displayValue(item)}
                        </li>
                    {/each}
                </ul>
                {@render button('}')}
            {/if}
        {/if}
    {:else if value instanceof Map}
        {#if isSmallValue(value)}
            <span class="text-orange-400">{'Map {'}</span>
            {#each value.entries() as [key, item], i (i)}
                {#if i > 0}{', '}{/if}
                {`${String(key)} => `}
                {@render displayValue(item)}
            {/each}
            <span class="text-orange-400">{'}'}</span>
        {:else}
            {let expanded = $state(false)}
            {#snippet button(text: string)}
                <button
                    class="inline cursor-pointer select-text"
                    onclick={(ev) => {
                        if (skipButtonPressIfTextSelect(ev.currentTarget)) return;
                        expanded = !expanded;
                    }}
                >
                    <span class="text-orange-400">{text}</span>
                </button>
            {/snippet}
            {@render button(expanded ? `Map {` : `Map { ... }`)}
            {#if expanded}
                <ul class="pl-4">
                    {#each value.entries() as [key, item], i (i)}
                        <li>
                            {`${String(key)} => `}
                            {@render displayValue(item)}
                        </li>
                    {/each}
                </ul>
                {@render button('}')}
            {/if}
        {/if}
    {:else if typeof value == 'object'}
        {#if isSmallValue(value)}
            <span class="text-orange-400">{'Object {'}</span>
            {#each Reflect.ownKeys(value).map((key) => [key, value[key]]) as [key, item], i (i)}
                {#if i > 0}{', '}{/if}
                {`${String(key)}: `}
                {@render displayValue(item)}
            {/each}
            <span class="text-orange-400">{'}'}</span>
        {:else}
            {let expanded = $state(false)}
            {#snippet button(text: string)}
                <button
                    class="inline cursor-pointer select-text"
                    onclick={(ev) => {
                        if (skipButtonPressIfTextSelect(ev.currentTarget)) return;
                        expanded = !expanded;
                    }}
                >
                    <span class="text-orange-400">{text}</span>
                </button>
            {/snippet}
            {@render button(expanded ? `Object {` : `Object { ... }`)}
            {#if expanded}
                <ul class="pl-4">
                    {#each Reflect.ownKeys(value).map( (key) => [key, value[key]] ) as [key, item], i (i)}
                        <li>
                            {String(key)}:
                            {@render displayValue(item)}
                        </li>
                    {/each}
                </ul>
                {@render button('}')}
            {/if}
        {/if}
    {:else}
        <span class="wrap-break-word whitespace-pre-wrap text-red-300">ERROR: UNDISPLAYABLE</span>
    {/if}
{/snippet}

{#snippet formatter(data: ConsoleFormattableData)}
    {#each data as value, i (i)}
        {@render displayValue(value, true)}
        {#if i > 0}{' '}{/if}
    {/each}
{/snippet}

{#snippet nodes(logs: MessageTree[])}
    {#each logs as log, i (i)}
        {@render node(log)}
    {/each}
{/snippet}

{#snippet time(date: Date)}
    <time datetime={date.toISOString()} class="float-right mt-1 text-sm text-zinc-500">
        {date.toLocaleString(undefined, {
            second: '2-digit',
            minute: '2-digit',
            hour: '2-digit',
            hour12: false
        })}
    </time>
{/snippet}

{#snippet node(log: MessageTree)}
    {#if log.type == 'clear'}
        <li class="border-y border-zinc-800 px-3">
            {@render time(log.time)}
            <span class="text-zinc-400 italic">Console was cleared</span>
        </li>
    {:else if log.type == 'group'}
        {const isCollapsed = $derived(!!collapsedGroups[log.id])}
        <li class="inline border-y border-zinc-900">
            <button
                type="button"
                onclick={(ev) => {
                    if (skipButtonPressIfTextSelect(ev.currentTarget)) return;
                    collapsedGroups[log.id] = !collapsedGroups[log.id];
                }}
                class="w-full cursor-pointer px-3 text-left text-zinc-400 select-text hover:bg-zinc-800/50"
            >
                {@render time(log.time)}
                <span class="text-zinc-500 select-none">
                    {isCollapsed ? '▶' : '▼'}
                </span>
                <span class="truncate">
                    {#if log.label.length > 0}
                        {@render formatter(log.label)}
                    {:else}
                        <span class="text-zinc-400 italic">
                            {'<no group label>'}
                        </span>
                    {/if}
                </span>
            </button>

            {#if !isCollapsed}
                <ol class="ml-3 border-l border-zinc-700/80 pl-2.5">
                    {@render nodes(log.children)}
                </ol>
            {/if}
        </li>
    {:else if log.type == 'log' || log.type == 'info' || log.type == 'debug' || log.type == 'warn' || log.type == 'error'}
        <li
            class="border-y px-3 {{
                warn: 'border-amber-500 text-amber-200',
                error: 'border-red-500 text-red-200',
                info: 'border-sky-800 text-sky-200',
                debug: 'border-purple-800 text-purple-300',
                log: 'border-zinc-800 text-zinc-100'
            }[log.type]}"
        >
            {@render time(log.time)}
            <!-- FIXME: I for the life of me cannot get this to be centered. -->
            <span
                class="rounded border px-1 text-[10px] font-semibold text-white {{
                    warn: 'border-amber-500 bg-amber-500',
                    error: 'border-red-500 bg-red-500',
                    info: 'border-sky-500 bg-sky-500',
                    debug: 'border-purple-700 bg-purple-600',
                    log: 'border-zinc-700 bg-zinc-800'
                }[log.type]}"
            >
                {log.type.toUpperCase()}
            </span>
            {@render formatter(log.data)}
        </li>
    {/if}
{/snippet}

<div>
    <div class="flex max-h-full w-full flex-col-reverse overflow-y-scroll">
        <ol
            class="bg-zinc-950 font-mono text-zinc-100 selection:bg-sky-500/30 selection:text-sky-100"
        >
            {#if tree.length === 0}
                <li class="border-y border-zinc-800 px-3">
                    <span class=" text-zinc-400 italic">Console is empty</span>
                </li>
            {:else}
                {@render nodes(tree)}
            {/if}
        </ol>
    </div>
</div>
