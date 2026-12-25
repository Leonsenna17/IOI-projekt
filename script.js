
const INDICATORS = [
    'marriage_age_sex_mean',
    'leaving_home_age',
    'house_price_income_relative_index'
];

const state = {
    data: [],
    years: [],
    year: 2020,
    indicator: 'marriage_age_sex_mean',
    selectedCountry: null
};

function selectCountry(countryCode) {
    const normalized = countryCode ? String(countryCode).trim().toUpperCase() : null;
    state.selectedCountry = state.selectedCountry === normalized ? null : normalized;
     if (typeof highlightMapCountry === "function") {
        highlightMapCountry(state.selectedCountry);
    }
    if (typeof drawGraph === "function") {
        drawGraph(state);
    }
}

function getCommonYears(rows, keys) {
    const years = rows
        .filter(row => row.year !== null && row.year !== undefined && keys.every(k => typeof row[k] === 'number' && !Number.isNaN(row[k])))
        .map(row => Number(row.year));
        return[...new Set(years)].sort((a,b) => a-b);
}

function setupSlider(years) {
    const slider = document.getElementById('year-slider');
    const label = document.getElementById('year-value');
    if (!slider || years.length === 0) return;

    slider.min = years[0];
    slider.max = years[years.length-1];

    if (!years.includes(state.year)) {
        state.year = years[years.length -1];
    }

    slider.value = state.year;
    if (label) label.textContent = state.year;

    slider.addEventListener('input', () => {
        state.year = Number(slider.value);
        if (label) label.textContent = state.year;
        renderAll();
    });
}

function setupIndicatorRadios() {
    const radios = document.querySelectorAll('input[name="indicator"]');
    radios.forEach(radio => {
        if (radio.checked) state.indicator = radio.value;

        radio.addEventListener('change', () => {
            if (radio.checked) {
                state.indicator = radio.value;
                renderAll();
            }
        });
    });
}

function renderAll() {
    if (typeof drawMap === 'function') drawMap(state);
    if (typeof drawGraph === 'function') drawGraph(state);
}

async function loadData() {
    const response = await fetch('data/eu_indicators.json');
    if(!response.ok) {
        throw new Error("Napaka pri nalaganju podatkov: ${response.status}");
    }
    const data = await response.json();
    state.data = data;
    state.years = getCommonYears(data, INDICATORS);

    console.log('Število zapisaov:', data.length);
    console.log('vsi indicators:', state.years);

    setupSlider(state.years);
    setupIndicatorRadios();
    renderAll();
}

loadData().catch(err =>  console.error(err));


