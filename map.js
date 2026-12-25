let euMap = null;
let euMapReady = false;
let latestState = null;

function normalizeGeo(code) {
    return code ? String(code).trim().toUpperCase() : null;
}

function getMapValues(state) {
    const values = {};
    state.data
        .filter(d => Number(d.year) === Number(state.year) && typeof d[state.indicator] === 'number')
        .forEach(d => {
            values[normalizeGeo(d.eurostat_geo)] = d[state.indicator];
        });
    return values;
}


// function for limits between the shades
function getBreaks(state, nClasses) {
    const all = state.data
        .map(d => d[state.indicator])
        .filter(v => typeof v === 'number' && !Number.isNaN(v));
    if (all.length === 0) return [];

    const min = Math.min(...all);
    const max = Math.max(...all);
    const step = (max-min) /nClasses;

    return Array.from({ length: nClasses -1 }, (_,i) => Math.round((min+step*(i+1))*10)/10);
}

// Koda države iz elementa zemljevida (podatki d3 ali id, npr. "em-nutsrg-SI")
function getElementCode(el) {
    const fromData = el.__data__?.properties?.id;
    if (fromData) return normalizeGeo(fromData);
    const match = (el.id || '').match(/^em-(?:nutsrg|cntrg)-([A-Z]{2})$/);
    return match ? match[1] : null;
}

function tagMapCountries() {
    document.querySelectorAll('#map path').forEach(el => {
        const code = getElementCode(el);
        if (code && code.length === 2) el.setAttribute('data-geo', code);
    });
}

// En sam poslušalec na celem SVG (dodan samo enkrat)
function bindMapClick() {
    const svg = document.getElementById('map');
    if (svg.dataset.clickBound) return;
    svg.dataset.clickBound = 'true';

    svg.addEventListener('click', event => {
        const el = event.target.closest('[data-geo]');
        if (!el) return;
        const code = el.getAttribute('data-geo');
        // klik deluje samo na države, ki so v podatkih
        const known = latestState.data.some(d => normalizeGeo(d.eurostat_geo) === code);
        if (known) selectCountry(code);
    });
}

function highlightMapCountry(selectedCode) {
    const svg = document.getElementById('map');
    if (!svg) return;

    svg.querySelectorAll('.country-outline').forEach(el => el.remove());
    const selected = normalizeGeo(selectedCode);
    if (!selected) return;

    svg.querySelectorAll(`path[data-geo="${selected}"]`).forEach(el => {
        // kopija oblike brez polnila, narisana nad vsemi mejami
        const outline = el.cloneNode(false);
        ['id', 'data-geo', 'style', 'class', 'ecl', 'fill'].forEach(a => outline.removeAttribute(a));
        outline.setAttribute('class', 'country-outline');
        el.parentNode.parentNode.appendChild(outline);
    });
}

function drawMap(state) {
    latestState = state;

    if (!euMap) {
        const builtFor = `${state.year}|${state.indicator}`;
        euMap = eurostatmap
            .map('choropleth')
            .svgId('map')
            .width(800)
            .height(600)
            .nutsLevel(0)
            .classificationMethod('threshold')
            .threshold(getBreaks(state, 5))
            .numberOfClasses(5)
            .onBuild(() => {
                euMapReady = true;
                tagMapCountries();
                bindMapClick();
                // če se je med nalaganjem premaknil drsnik, posodobimo
                if (`${latestState.year}|${latestState.indicator}` !== builtFor) drawMap(latestState);
                else highlightMapCountry(latestState.selectedCountry);
            });
        euMap.statData().setData(getMapValues(state));
        euMap.build();
        return;
    }

    if (!euMapReady) return;

    euMap.statData().setData(getMapValues(state));
    euMap.threshold(getBreaks(state, 5));
    euMap.updateStatValues();
    tagMapCountries();
    highlightMapCountry(state.selectedCountry);
}