function getMapValues(state) {
    const values = {};
    state.data
        .filter(d => Number(d.year) === Number(state.year) && d[state.indicator] != null)
        .forEach(d => {
            values[d.eurostat_geo] = d[state.indicator];
        });
    return values;
}

// function for limits between the shades
function getBreaks(state, nClasses) {
    const all = state.data
        .map(d => d[state.indicator])
        .filter(v => typeof v === 'number');
    const min = Math.min(...all);
    const max = Math.max(...all);
    const step = (max-min) /nClasses;

    return Array.from({ length: nClasses -1 }, (_,i) => Math.round((min+step*(i+1))*10)/10);
}

function drawMap(state) {
//    console.log('vrednosti za map:', getMapValues(state));
//    console.log('meje razredov:', getBreaks(state,5)); // 5 razderov barve
    const values = getMapValues(state);
    const breaks = getBreaks(state, 5);
    document.getElementById('map').innerHTML = '';

    const map = eurostatmap
        .map('choropleth')
        .svgId('map')                  // kam riše
        .width(800)
        .height(600)
        .nutsLevel(0)                    // države (ne regije)
        .classificationMethod('threshold')    // uporabi naše meje
        .threshold(getBreaks(state, 5))
        .numberOfClasses(5)
    
    Object.entries(values).forEach(([Geolocation, value]) => {
        map.statData().set(Geolocation, value);
    });
    
    map.build();
}