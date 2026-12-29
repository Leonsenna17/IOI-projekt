function drawGraph(state) {
    if (!state || !Array.isArray(state.data) || state.data.length === 0) return;

    const colors = getVisualizationColors();

    const marriageBreaks = getBreaks(
        {
            ...state,
            indicator: 'marriage_age_sex_mean'
        },
        colors.length
    );
    const selected = state.selectedCountry ? String(state.selectedCountry).trim().toUpperCase():null;

    const rows = state.data.filter(d =>
        Number(d.year) === Number(state.year) &&
        typeof d.leaving_home_age === "number" &&
        typeof d.house_price_income_relative_index === "number"
    )
    .map(d => ({
        ...d,
        geo_code: d.eurostat_geo ? String(d.eurostat_geo).trim().toUpperCase() : ""
    }));

    const selectedExpr = selected ? JSON.stringify(selected) : "null";
    const isSelected = `datum.geo_code === ${selectedExpr}`;

    const xEnc = {
        field: "house_price_income_relative_index",
        type: "quantitative",
        scale: { zero: false },
        title: "Relativni stroški stanovanj"
    };
    const yEnc = {
        field: "leaving_home_age",
        type: "quantitative",
        scale: { zero: false },
        title: "Starost ob odhodu od doma"
    };

    const spec = {
        $schema: "https://vega.github.io/schema/vega-lite/v5.json",
        width: 520,
        height: 420,
        data: { values: rows },
        layer: [
            {
                mark: { type: "circle", cursor: "pointer" },
                encoding: {
                    x: xEnc,
                    y: yEnc,
                    color: {
                        field: "marriage_age_sex_mean",
                        type: "quantitative",
                        title: "Povprečna starost ob poroki",

                        scale: {
                            type: "threshold",
                            domain: marriageBreaks,
                            range: colors
                        },

                        legend: {
                            type: "symbol"
                        }
                    },
                    size: selected
                        ? { condition: { test: isSelected, value: 280 }, value: 120 }
                        : { value: 140 },
                    opacity: selected
                        ? { condition: { test: isSelected, value: 1 }, value: 0.22 }
                        : { value: 1 },
                    stroke: selected
                        ? { condition: { test: isSelected, value: "#1E2B45" }, value: "#ffffff" }
                        : { value: "#ffffff" },
                    strokeWidth: selected
                        ? { condition: { test: isSelected, value: 3 }, value: 1 }
                        : { value: 1 },
                    tooltip: [
                        { field: "country", type: "nominal", title: "Država" },
                        { field: "eurostat_geo", type: "nominal", title: "Koda" },
                        { field: "year", type: "quantitative", title: "Leto" },
                        { field: "leaving_home_age", type: "quantitative", title: "Odhod od doma" },
                        { field: "house_price_income_relative_index", type: "quantitative", title: "Stanovanja" },
                        { field: "marriage_age_sex_mean", type: "quantitative", title: "Poroka" }
                    ]
                }
            },
            ...(selected ? [{
                transform: [{ filter: isSelected }],
                mark: {
                    type: "text",
                    align: "left",
                    dx: 12,
                    dy: -6,
                    fontSize: 13,
                    fontWeight: "bold",
                    fill: "#1E2B45"
                },
                encoding: {
                    x: xEnc,
                    y: yEnc,
                    text: { field: "country", type: "nominal" }
                }
            }] : [])
        ]
    };

    vegaEmbed("#graph", spec, { actions: false })
    .then(({view}) => {
        view.addEventListener("click", (event, item) => {
            const datum = item?.datum ?? event?.item?.datum;
            const code = datum?.geo_code;
            if (code && typeof selectCountry === "function") {
                selectCountry(code);
            }
        });
    })
    .catch(err => console.error("Vega napaka:", err));
}