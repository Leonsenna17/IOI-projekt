function drawGraph(state) {
    if (!state || !Array.isArray(state.data) || state.data.length === 0) return;

    const rows = state.data.filter(d =>
        Number(d.year) === Number(state.year) &&
        typeof d.leaving_home_age === "number" &&
        typeof d.house_price_income_relative_index === "number"
    );

    const spec = {
        $schema: "https://vega.github.io/schema/vega-lite/v5.json",
        width: 520,
        height: 420,
        data: { values: rows },
        mark: { type: "circle", size: 140 },
        encoding: {
            x: {
                field: "house_price_income_relative_index",
                type: "quantitative",
                scale: { zero: false },
                title: "Relativni stroški stanovanj"
            },
            y: {
                field: "leaving_home_age",
                type: "quantitative",
                scale: { zero: false },
                title: "Starost ob odhodu od doma"
            },
            color: {
                field: "marriage_age_sex_mean",
                type: "quantitative",
                title: "Povprečna starost ob poroki"
            },
            opacity: state.selectedCountry
                ? {
                    condition: { test: `datum.country_code === '${state.selectedCountry}'`, value: 1 },
                    value: 0.25
                }
                : { value: 0.85 },
            tooltip: [
                { field: "country", type: "nominal", title: "Država" },
                { field: "year", type: "quantitative", title: "Leto" },
                { field: "leaving_home_age", type: "quantitative", title: "Odhod od doma" },
                { field: "house_price_income_relative_index", type: "quantitative", title: "Stanovanja" },
                { field: "marriage_age_sex_mean", type: "quantitative", title: "Poroka" }
            ]
        }
    };

    vegaEmbed("#graph", spec, { actions: false }).catch(err => console.error("Vega napaka:", err));
}
