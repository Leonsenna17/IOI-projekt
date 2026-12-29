function getVisualizationColors() {
    const styles = getComputedStyle(
        document.documentElement
    );

    return [
        '--viz-blue-1',
        '--viz-blue-2',
        '--viz-blue-3',
        '--viz-blue-4',
        '--viz-blue-5'
    ].map(variable =>
        styles.getPropertyValue(variable).trim()
    );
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
    const ticks = document.getElementById('year-ticks');
    const playButton = document.getElementById('play-button');

    if (!slider || years.length === 0) return;

    const firstYear = years[0];
    const lastYear = years[years.length - 1];

    const playbackDelay = 1500;
    let playbackTimer = null;

    // Set slider range
    slider.min = firstYear;
    slider.max = lastYear;

    // Generate year labels
    if (ticks) {
        ticks.replaceChildren();

        for (let year = firstYear; year <= lastYear; year++) {
            const tick = document.createElement('span');

            tick.textContent = year;
            tick.dataset.year = year;

            ticks.appendChild(tick);
        }
    }

    // Set initial year
    if (!years.includes(state.year)) {
        state.year = lastYear;
    }

    // Update the year labels
    function updateLabels() {
        slider.value = state.year;

        if (label) {
            label.textContent = state.year;
        }

        if (ticks) {
            ticks.querySelectorAll('span').forEach(tick => {
                tick.classList.toggle(
                    'is-active',
                    Number(tick.dataset.year) === state.year
                );
            });
        }
    }

    updateLabels();

    // Update both visualizations
    function updateYear(year) {
        state.year = year;

        updateLabels();
        renderAll();
    }

    // Update playback button state
    function updatePlayButton(isPlaying) {
        if (!playButton) return;

        playButton.dataset.playing = String(isPlaying);

        const description = isPlaying
            ? 'Pause animation'
            : 'Play animation';

        playButton.setAttribute('aria-label', description);
        playButton.title = description;
    }

    // Stop playback
    function stopPlayback() {
        clearInterval(playbackTimer);
        playbackTimer = null;

        updatePlayButton(false);
    }

    // Start playback
    function startPlayback() {
        if (playbackTimer !== null || years.length < 2) {
            return;
        }

        if (state.year >= lastYear) {
            updateYear(firstYear);
        }

        updatePlayButton(true);

        playbackTimer = setInterval(() => {
            const nextYear = years.find(
                year => year > state.year
            );

            if (nextYear === undefined) {
                stopPlayback();
                return;
            }

            updateYear(nextYear);

            if (nextYear === lastYear) {
                stopPlayback();
            }

        }, playbackDelay);
    }

    // Manual slider interaction
    slider.addEventListener('input', () => {
        stopPlayback();
        updateYear(Number(slider.value));
    });

    // Play / Pause interaction
    if (playButton) {
        playButton.disabled = years.length < 2;

        playButton.addEventListener('click', () => {
            if (playbackTimer === null) {
                startPlayback();
            } else {
                stopPlayback();
            }
        });
    }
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

