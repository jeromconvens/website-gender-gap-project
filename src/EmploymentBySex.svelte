<script>
    import countryJson from './lfsi_emp_a__custom_24686654_jsonstat.json';
    import { Plot, Line, Dot, Text, RuleX, RuleY } from 'svelteplot';

    // Story page version: only the EU or one country (no NUTS 2 regions), no title and no dropdowns.
    // The page has the country selector of chapter 3 and passes the chosen code (EU27_2020 for the EU).
    let { code = 'EU27_2020', menColor = '#1d6fb8', womenColor = '#e07b00' } = $props();


    // ==========================================
    // 1. CONFIGURATION
    // ==========================================

    // The two lines of the graph. The codes are the ones Eurostat uses for sex.
    const SEXES = $derived([
        { code: 'M', label: 'Men', color: menColor },
        { code: 'F', label: 'Women', color: womenColor }
    ]);

    // Meaning of the Eurostat flags that can follow a value ("bu" = break + low reliability).
    const FLAGS = { b: 'Break in time series', d: 'Definition differs', u: 'Low reliability' };
    const flagNotes = (flag) => [...flag].map((ch) => FLAGS[ch]).filter(Boolean);


    // ==========================================
    // 1b. JSON-STAT READER (Eurostat downloads)
    // ==========================================

    // Minimal reader for the JSON-stat 2.0 files that Eurostat's data browser exports.
    //
    // A JSON-stat dataset is one long list of values. A value's position in that list is
    // worked out from the dimensions (freq, unit, sex, age, geo, time, ...), the last
    // dimension changing fastest. This file turns that list into something easy to query:
    //
    //   const data = readJsonStat(json);
    //   data.years              -> [2014, 2015, ...]
    //   data.sexes              -> ['M', 'F'] (the sex codes that are in the file)
    //   data.points('BE21','F') -> [{year, value, flag} | null, ...]  one entry per year

    function readJsonStat(ds) {
        const ids = ds.id;
        const sizes = ds.size;

        // Category codes of every dimension, in the order of the data (index can be an object or an array).
        const dims = ids.map((id) => {
            const cat = ds.dimension[id].category;
            const idx = cat.index;
            const codes = Array.isArray(idx)
                ? idx
                : Object.keys(idx).sort((a, b) => idx[a] - idx[b]);
            return { id, codes, labels: cat.label ?? {} };
        });

        // stride[i] = how far apart two neighbouring categories of dimension i are in the value list.
        const strides = new Array(ids.length);
        let total = 1;
        for (let i = ids.length - 1; i >= 0; i--) {
            strides[i] = total;
            total *= sizes[i];
        }

        const iGeo = ids.indexOf('geo');
        const iSex = ids.indexOf('sex');
        const iTime = ids.indexOf('time');
        if (iGeo < 0 || iTime < 0) throw new Error('JSON-stat file needs a geo and a time dimension');

        // Any other dimension (unit, age, ...) that has several categories would mix different
        // measures in one line, so only its first category is used.
        const others = ids
            .map((_, i) => i)
            .filter((i) => i !== iGeo && i !== iSex && i !== iTime && sizes[i] > 1);
        if (others.length) {
            console.warn(
                'JSON-stat: more than one category in',
                others.map((i) => ids[i]).join(', '),
                '- only the first category of each is used.'
            );
        }

        // "geo|sex" -> Map(year -> {value, flag})
        const store = new Map();
        const geos = new Set();
        const sexes = new Set();

        for (let p = 0; p < total; p++) {
            const value = ds.value[p]; // works for both the array and the object form
            if (value == null) continue;

            const at = (i) => Math.floor(p / strides[i]) % sizes[i];
            if (others.some((i) => at(i) !== 0)) continue;

            const geo = dims[iGeo].codes[at(iGeo)];
            const sex = iSex < 0 ? 'T' : dims[iSex].codes[at(iSex)];
            const year = Number(dims[iTime].codes[at(iTime)]);

            const flag = typeof ds.status === 'string' ? ds.status : (ds.status?.[p] ?? '');

            const key = `${geo}|${sex}`;
            if (!store.has(key)) store.set(key, new Map());
            store.get(key).set(year, { year, value, flag });
            geos.add(geo);
            sexes.add(sex);
        }

        // Geo codes of the file, also the ones without any value (their label is still useful).
        for (const g of dims[iGeo].codes) geos.add(g);

        const years = dims[iTime].codes.map(Number);

        return {
            code: ds.extension?.id ?? '',
            label: ds.label ?? '',
            years,
            geos,
            geoLabels: dims[iGeo].labels,
            sexes: [...sexes],
            sexLabels: iSex < 0 ? { T: 'Total' } : dims[iSex].labels,

            /** One entry per year of the file: {year, value, flag}, or null where Eurostat has no value. */
            points(geo, sex) {
                const m = store.get(`${geo}|${sex}`);
                return years.map((y) => m?.get(y) ?? null);
            }
        };
    }


    // ==========================================
    // 2. DATA
    // ==========================================

    // The country file (the EU-27 is in it too), straight from the Eurostat data browser.
    const source = readJsonStat(countryJson);

    // The place that is shown.
    const geo = $derived(code || 'EU27_2020');

    // The lines that exist in the file (men and/or women).
    const lines = $derived(SEXES.filter((s) => source.sexes.includes(s.code)));


    // ==========================================
    // 5. PLOT DATA
    // ==========================================

    /** Observed points of one line; `segment` increases after each gap so lines break at missing years. */
    function buildRows(s) {
        let seg = 0;
        const out = [];
        for (const p of source.points(geo, s.code)) {
            if (!p) {
                seg++;
                continue;
            }
            out.push({
                sex: s.code,
                segment: `${s.code}#${seg}`,
                year: p.year,
                value: p.value,
                flag: p.flag
            });
        }
        return out;
    }

    const rows = $derived(lines.flatMap(buildRows));

    // x-axis: the years of the file that is shown (the country file is shorter than the regional one).
    const x0 = $derived(source.years[0]);
    const x1 = $derived(source.years[source.years.length - 1]);

    // y-axis: the data range rounded outwards to multiples of 5. A line chart does not have to start at 0.
    const yMin = $derived(
        rows.length ? Math.max(0, Math.floor((Math.min(...rows.map((r) => r.value)) - 1) / 5) * 5) : 0
    );
    const yMax = $derived(
        rows.length ? Math.min(100, Math.ceil((Math.max(...rows.map((r) => r.value)) + 1) / 5) * 5) : 100
    );

    // The gap (men minus women) in the first and in the last year, drawn between the two lines.
    const gapMarks = $derived(
        [x0, x1]
            .map((year) => {
                const men = rows.find((r) => r.sex === 'M' && r.year === year);
                const women = rows.find((r) => r.sex === 'F' && r.year === year);
                if (!men || !women) return null;
                return {
                    year,
                    men: men.value,
                    women: women.value,
                    middle: (men.value + women.value) / 2,
                    gap: men.value - women.value,
                    last: year === x1
                };
            })
            .filter(Boolean)
    );
    const gapLabel = (g) =>
        g.gap >= 0 ? `Gap ${g.gap.toFixed(1)} pts` : `Women ahead ${(-g.gap).toFixed(1)} pts`;

    // The colour of a change: light green = up, light red = down. For the gap it is the other way round
    // (a smaller gap is good news), so the gap passes reversed = true.
    const changeClass = (n, reversed = false) =>
        n === null || Math.abs(n) < 0.05 ? '' : (n > 0) !== reversed ? 'up' : 'down';

    // "+0.6" or "−1.2" (the minus sign is a real minus, not a hyphen)
    const signed = (n) => (n > 0 ? '+' : n < 0 ? '−' : '±') + Math.abs(n).toFixed(1);

    // Sex labels that are in the file, used in the message when men/women are missing.
    const foundSexes = $derived(
        source.sexes.map((c) => source.sexLabels[c] ?? c).join(', ') || 'nothing'
    );


    // ==========================================
    // 6. HOVER
    // ==========================================

    // Plot margins are set explicitly so pointer positions can be mapped to years.
    const M = { top: 12, right: 16, bottom: 28, left: 46 };
    const PLOT_HEIGHT = 460; // the same height as the graph next to it
    const HIT_RADIUS = 40; // px, how close the pointer has to be to a year

    // The div around the plot, used to measure the svg.
    let chartEl = $state(null);

    /** @type {{year: number, left: number, top: number, flip: boolean, entries: any[]} | null} */
    let hover = $state(null);

    // Years that have at least one point; only those can be hovered.
    const hoverYears = $derived([...new Set(rows.map((r) => r.year))]);

    // Find the year closest to the pointer and show both lines' values for that year.
    function onMove(e) {
        const svg = chartEl?.querySelector('svg');
        if (!svg || !rows.length) {
            hover = null;
            return;
        }
        const s = svg.getBoundingClientRect();
        const c = chartEl.getBoundingClientRect();

        const px = e.clientX - s.left;
        const py = e.clientY - s.top;
        const iw = s.width - M.left - M.right;
        const xOf = (year) => M.left + ((year - x0) / (x1 - x0)) * iw;

        let best = null;
        let bestD = Infinity;
        for (const y of hoverYears) {
            const d = Math.abs(xOf(y) - px);
            if (d < bestD) {
                bestD = d;
                best = y;
            }
        }

        if (best == null || bestD > HIT_RADIUS) {
            hover = null;
            return;
        }

        // For every line: the value, and the change in % compared with the year before.
        const entries = lines
            .map((l) => {
                const row = rows.find((r) => r.sex === l.code && r.year === best);
                const before = rows.find((r) => r.sex === l.code && r.year === best - 1);
                return { ...l, row, change: row && before ? ((row.value - before.value) / before.value) * 100 : null };
            })
            .filter((en) => en.row);

        // The gap (men minus women) of this year and of the year before.
        const gapIn = (year) => {
            const men = rows.find((r) => r.sex === 'M' && r.year === year);
            const women = rows.find((r) => r.sex === 'F' && r.year === year);
            return men && women ? men.value - women.value : null;
        };
        const gap = gapIn(best);
        const gapBefore = gapIn(best - 1);

        hover = {
            year: best,
            left: s.left - c.left + chartEl.scrollLeft + xOf(best),
            // the tooltip is about 120px high and centred on "top": keep it inside the chart
            top: s.top - c.top + Math.min(Math.max(py, 70), s.height - 70),

            // Years on the right side get the tooltip on their left.
            flip: xOf(best) > s.width * 0.5,
            entries,
            gap,
            gapChange: gap !== null && gapBefore !== null ? gap - gapBefore : null,
            hasBefore: entries.some((en) => en.change !== null)
        };
    }

    // A new place: close the tooltip.
    $effect(() => {
        geo;
        hover = null;
    });
</script>

<section class="viz">
    <div class="card">
        {#if rows.length}
            <ul class="legend" aria-label="Legend">
                {#each lines as l (l.code)}
                    <li>
                        <svg width="28" height="10" aria-hidden="true">
                            <line x1="0" y1="5" x2="28" y2="5" stroke={l.color} stroke-width="3" />
                            <circle cx="14" cy="5" r="4" fill={l.color} />
                        </svg>
                        {l.label}
                    </li>
                {/each}
            </ul>

            <!-- The hover readout is a pointer-only enhancement; the values are also in the Eurostat tables. -->
            <!-- svelte-ignore a11y_no_static_element_interactions -->
            <div
                class="chart"
                bind:this={chartEl}
                onpointermove={onMove}
                onpointerleave={() => (hover = null)}
            >
                <Plot
                    height={PLOT_HEIGHT}
                    marginTop={M.top}
                    marginRight={M.right}
                    marginBottom={M.bottom}
                    marginLeft={M.left}
                    x={{
                        label: null,
                        ticks: source.years,
                        tickFormat: (d) => String(d),
                        domain: [x0, x1]
                    }}
                    y={{ label: '%', grid: true, domain: [yMin, yMax] }}
                >
                    {#if yMin === 0}
                        <RuleY data={[0]} />
                    {/if}

                    <!-- The gap in the first and in the last year -->
                    {#each gapMarks as g (g.year)}
                        <Line
                            data={[
                                { year: g.year, value: g.men },
                                { year: g.year, value: g.women }
                            ]}
                            x="year"
                            y="value"
                            stroke="#222"
                            strokeWidth={1.5}
                            strokeDasharray="3,3"
                        />
                        <Text
                            data={[{ year: g.year, value: g.middle }]}
                            x="year"
                            y="value"
                            text={gapLabel(g)}
                            textAnchor={g.last ? 'end' : 'start'}
                            dx={g.last ? -8 : 8}
                            fontSize={13}
                            fontWeight="bold"
                            fill="#222"
                        />
                    {/each}

                    <!-- Highlight of the hovered year -->
                    {#if hover}
                        <RuleX data={[hover.year]} stroke="#9aa5b1" />
                    {/if}

                    <!-- One line per sex, with the color passed directly so graph and legend always match -->
                    {#each lines as l (l.code)}
                        {@const lineRows = rows.filter((r) => r.sex === l.code)}
                        <Line
                            data={lineRows}
                            x="year"
                            y="value"
                            z="segment"
                            stroke={l.color}
                            strokeWidth={2.5}
                        />
                        <Dot data={lineRows} x="year" y="value" r={4} fill={l.color} />

                        <!-- Low-reliability points are drawn hollow on top -->
                        <Dot
                            data={lineRows.filter((r) => r.flag.includes('u'))}
                            x="year"
                            y="value"
                            r={4}
                            fill="white"
                            stroke={l.color}
                            strokeWidth={1.5}
                        />
                    {/each}

                    {#if hover}
                        {#each hover.entries as en (en.code)}
                            <Dot
                                data={[en.row]}
                                x="year"
                                y="value"
                                r={6}
                                fill={en.color}
                                stroke="black"
                                strokeWidth={2}
                            />
                        {/each}
                    {/if}
                </Plot>

                <!-- Tooltip with the year and the rate of every line -->
                {#if hover}
                    <div
                        class="tooltip"
                        class:flip={hover.flip}
                        style:left="{hover.left}px"
                        style:top="{hover.top}px"
                        role="status"
                    >
                        <strong>{hover.year}</strong>
                        <dl>
                            {#each hover.entries as en (en.code)}
                                <dt style:--c={en.color}>{en.label}</dt>
                                <dd>{en.row.value.toFixed(1)} %</dd>
                                <dd class="chg {changeClass(en.change)}">{en.change !== null ? signed(en.change) + ' %' : ''}</dd>
                            {/each}
                            {#if hover.gap !== null}
                                <dt style:--c="#222">Gap</dt>
                                <dd>{hover.gap.toFixed(1)} pts</dd>
                                <dd class="chg {changeClass(hover.gapChange, true)}">{hover.gapChange !== null ? signed(hover.gapChange) + ' pts' : ''}</dd>
                            {/if}
                        </dl>
                        {#if hover.hasBefore}
                            <small>Change compared with {hover.year - 1}</small>
                        {/if}
                        {#each hover.entries as en (en.code)}
                            {#each flagNotes(en.row.flag) as note}
                                <small>{en.label}: {note.toLowerCase()}</small>
                            {/each}
                        {/each}
                    </div>
                {/if}
            </div>

            <p class="note">
                Hollow points are low-reliability values (Eurostat flag “u”).
            </p>
        {:else if !lines.length}
            <div class="empty">
                <p>No values for men or women in this file</p>
                <p>
                    The file only contains: {foundSexes}.
                    Download it again from Eurostat with Sex set to Males and Females.
                </p>
            </div>
        {:else}
            <div class="empty">
                <p>No data for this place</p>
                <p>Eurostat has no published values for it. Pick another one.</p>
            </div>
        {/if}
    </div>
</section>

<style>
    .viz {
        --ink: #17202b;
        --muted: #5b6776;
        --line: #d6dde5;
        --paper: #fff;
        --wash: #f3f6f9;

        max-width: 60rem;
        margin: 0 auto;
        padding: 1.5rem 1rem 3rem;
        color: var(--ink);
        font-family: 'Source Sans 3', 'Segoe UI', system-ui, sans-serif;
        line-height: 1.45;
    }

    /* GRAPH CARD */

    /* the page puts this chart in its own white card, so no second border here */
    .card {
        background: var(--paper);
    }
    .chart {
        position: relative;
    }
    .note {
        margin: 0.5rem 0 0;
        font-size: 0.85rem;
        color: var(--muted);
    }


    /* LEGEND (above the graph) */

    .legend {
        display: flex;
        flex-wrap: wrap;
        gap: 0.4rem 1.25rem;
        margin: 0 0 0.5rem;
        padding: 0;
        list-style: none;
        font-size: 0.9rem;
    }
    .legend li {
        display: flex;
        gap: 0.5rem;
        align-items: center;
    }


    /* HOVER TOOLTIP */

    .tooltip {
        position: absolute;
        z-index: 2;
        display: flex;
        flex-direction: column;
        min-width: 9rem;
        padding: 0.5rem 0.7rem;
        white-space: nowrap;
        border: 1px solid var(--line);
        border-radius: 4px;
        background: var(--paper);
        box-shadow: 0 2px 8px rgb(23 32 43 / 0.18);
        font-size: 0.85rem;
        line-height: 1.3;
        pointer-events: none;
        transform: translate(14px, -50%);
    }
    .tooltip.flip {
        transform: translate(calc(-100% - 14px), -50%);
    }
    .tooltip dl {
        display: grid;
        grid-template-columns: auto auto auto;
        gap: 0.1rem 0.8rem;
        margin: 0.35rem 0 0;
    }
    .tooltip dt {
        padding-left: 0.5rem;
        border-left: 4px solid var(--c);
        color: var(--muted);
    }
    .tooltip dd {
        margin: 0;
        font-weight: 600;
        text-align: right;
    }
    .tooltip dd.chg {
        font-weight: 600;
        color: var(--muted);
        white-space: nowrap;
    }
    .tooltip dd.chg.up {
        color: #3aa563;
    }
    .tooltip dd.chg.down {
        color: #e0584f;
    }
    .tooltip small {
        margin-top: 0.3rem;
        color: var(--muted);
    }


    /* EMPTY STATE */

    .empty {
        padding: 2.5rem 1rem;
        border: 1px dashed var(--line);
        border-radius: 6px;
        text-align: center;
        color: var(--muted);
    }
    .empty p {
        margin: 0.2rem 0;
    }
    .empty p:first-child {
        color: var(--ink);
        font-weight: 600;
    }
</style>
