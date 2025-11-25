class ChartManager {
    constructor() {
        this.charts = {};
        this.bindEvents();
    }

    bindEvents() {
    }

    renderCharts(filteredData) {
        const grouped = this.groupByContract(filteredData);
        this.renderTypeChart(grouped);
        this.renderExpirationChart(grouped);
    }

    renderTypeChart(filteredData) {
        const ctx = document.getElementById('typeChart').getContext('2d');
        
        if (this.charts.typeChart) {
            this.charts.typeChart.destroy();
        }
        
        const typeCounts = {};
        const typeValues = {};
        filteredData.forEach(item => {
            const key = item.tipo || '';
            typeCounts[key] = (typeCounts[key] || 0) + 1;
            typeValues[key] = (typeValues[key] || 0) + (item.__adjustedMontante || 0);
        });
        const labels = Object.keys(typeCounts);
        const data = labels.map(l => typeCounts[l]);
        const values = labels.map(l => typeValues[l]);
        const colors = this.generateColors(labels.length);
        
        const chartType = 'doughnut';
        
        this.charts.typeChart = new Chart(ctx, {
            type: chartType,
            data: {
                labels: labels,
                datasets: [{
                    data: data,
                    backgroundColor: colors,
                    borderWidth: chartType === 'bar' ? 0 : 2,
                    borderColor: '#fff'
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                animation: {
                    duration: 0
                },
                plugins: {
                    legend: {
                        position: chartType === 'doughnut' ? 'right' : 'top',
                        labels: {
                            padding: 20,
                            usePointStyle: true,
                            font: {
                                size: 12,
                                weight: '500'
                            }
                        }
                    },
                    tooltip: {
                        backgroundColor: 'rgba(0, 0, 0, 0.8)',
                        titleColor: '#fff',
                        bodyColor: '#fff',
                        borderColor: 'rgba(255, 255, 255, 0.1)',
                        borderWidth: 1,
                        cornerRadius: 8,
                        displayColors: true,
                        callbacks: {
                            label: (context) => {
                                const total = context.dataset.data.reduce((a, b) => a + b, 0);
                                const percentage = ((context.parsed * 100) / total).toFixed(1);
                                const val = values[context.dataIndex] || 0;
                                return `${context.label}: ${context.parsed} (${percentage}%) • ${this.formatCurrency(val)}`;
                            }
                        }
                    }
                },
                scales: chartType === 'bar' ? {
                    y: {
                        beginAtZero: true,
                        ticks: {
                            stepSize: Math.max(1, Math.ceil(Math.max(...data) / 10)),
                            maxTicksLimit: 10,
                            font: {
                                size: 11
                            },
                            color: '#6b7280'
                        },
                        grid: {
                            color: 'rgba(0, 0, 0, 0.05)',
                            drawBorder: false
                        }
                    },
                    x: {
                        ticks: {
                            font: {
                                size: 11
                            },
                            color: '#6b7280',
                            maxRotation: 45
                        },
                        grid: {
                            display: false
                        }
                    }
                } : {},
                interaction: {
                    intersect: false,
                    mode: 'index'
                }
            }
        });
    }

    renderExpirationChart(filteredData) {
        const ctx = document.getElementById('expirationChart').getContext('2d');
        
        if (this.charts.expirationChart) {
            this.charts.expirationChart.destroy();
        }
        
        const categories = ['vencidos', '1mes', '2meses', '3meses'];
        const labels = ['Vencidos', 'Até 30 dias', '30–60 dias', '>60 dias'];
        const colors = [
            '#dc2626',
            '#fbbf24',
            '#3b82f6',
            '#2563eb'
        ];
        
        const counts = categories.map(cat => filteredData.filter(item => item.categoria === cat).length);
        const values = categories.map(cat => filteredData
            .filter(item => item.categoria === cat)
            .reduce((acc, it) => acc + (it.__adjustedMontante || 0), 0)
        );
        
        const maxValue = Math.max(...counts);
        
        const chart = new Chart(ctx, {
            type: 'bar',
            data: {
                labels: labels,
                datasets: [{
                    label: 'Quantidade de Contratos',
                    data: counts,
                    backgroundColor: colors,
                    borderRadius: 8,
                    borderSkipped: false,
                    hoverBackgroundColor: colors.map(color => this.adjustColorBrightness(color, -20))
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                animation: {
                    duration: 300,
                    easing: 'easeOutQuart'
                },
                layout: {
                    padding: { top: 40 }
                },
                plugins: {
                    customBarLabels: true,
                    legend: {
                        display: false
                    },
                    tooltip: {
                        backgroundColor: 'rgba(0, 0, 0, 0.8)',
                        titleColor: '#fff',
                        bodyColor: '#fff',
                        borderColor: 'rgba(255, 255, 255, 0.1)',
                        borderWidth: 1,
                        cornerRadius: 8,
                        displayColors: true,
                        callbacks: {
                            title: function(context) {
                                return `Período: ${context[0].label}`;
                            },
                            label: (context) => {
                                const total = context.dataset.data.reduce((a, b) => a + b, 0);
                                const percentage = total > 0 ? ((context.parsed.y * 100) / total).toFixed(1) : '0';
                                const idx = context.dataIndex;
                                const val = values[idx] || 0;
                                return `Contratos: ${context.parsed.y} (${percentage}%) • ${this.formatCurrency(val)}`;
                            }
                        }
                    }
                },
                scales: {
                    y: {
                        beginAtZero: true,
                        ticks: {
                            stepSize: Math.max(1, Math.ceil(maxValue / 8)),
                            maxTicksLimit: 8,
                            font: {
                                size: 9
                            },
                            color: '#6b7280',
                            callback: function(value) {
                                return Number.isInteger(value) ? value : '';
                            }
                        },
                        grid: {
                            color: 'rgba(0, 0, 0, 0.05)',
                            drawBorder: false
                        },
                        title: {
                            display: false
                        }
                    },
                    x: {
                        ticks: {
                            font: {
                                size: 9,
                                weight: '500'
                            },
                            color: '#6b7280'
                        },
                        grid: {
                            display: false
                        }
                    }
                },
                interaction: {
                    intersect: false,
                    mode: 'index'
                }
            }
        });
        chart.$labelsData = { counts, values, labels };
        this.charts.expirationChart = chart;
    }

    groupByContract(data) {
        const map = new Map();
        for (const it of data) {
            const key = `${it.empresa || ''}|${it.contrato || ''}`;
            const v = typeof it.montanteCondicaoNumeric === 'number' ? it.montanteCondicaoNumeric : 0;
            if (!map.has(key)) {
                map.set(key, { items: [it], sum: v });
            } else {
                const obj = map.get(key);
                obj.items.push(it);
                obj.sum += v;
            }
        }
        const out = [];
        for (const [, obj] of map) {
            const rep = obj.items[0];
            const adjusted = obj.items.length > 0 ? obj.sum / obj.items.length : obj.sum;
            const clone = { ...rep, __adjustedMontante: adjusted };
            out.push(clone);
        }
        return out;
    }

    formatCurrency(value) {
        try {
            return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value || 0);
        } catch {
            return `R$ ${(value || 0).toFixed(2)}`;
        }
    }

    destroyCharts() {
        Object.values(this.charts).forEach(chart => {
            if (chart && typeof chart.destroy === 'function') {
                chart.destroy();
            }
        });
        this.charts = {};
    }

    generateColors(count) {
        const colors = [
            '#2563eb',
            '#64748b',
            '#059669',
            '#dc2626',
            '#d97706',
            '#7c3aed',
            '#0891b2',
            '#65a30d',
            '#be123c',
            '#0f766e'
        ];
        
        if (count > colors.length) {
            const baseColors = ['#2563eb', '#64748b', '#059669', '#dc2626', '#d97706'];
            const generated = [];
            
            for (let i = 0; i < count; i++) {
                const baseColor = baseColors[i % baseColors.length];
                const opacity = 0.8 - (Math.floor(i / baseColors.length) * 0.2);
                const opacityHex = Math.floor(opacity * 255).toString(16).padStart(2, '0');
                generated.push(baseColor + opacityHex);
            }
            return generated;
        }
        
        return colors.slice(0, count);
    }

    adjustColorBrightness(color, amount) {
        const usePound = color[0] === '#';
        const col = usePound ? color.slice(1) : color;
        
        const num = parseInt(col, 16);
        let r = (num >> 16) + amount;
        let g = (num >> 8 & 0x00FF) + amount;
        let b = (num & 0x0000FF) + amount;
        
        r = r > 255 ? 255 : r < 0 ? 0 : r;
        g = g > 255 ? 255 : g < 0 ? 0 : g;
        b = b > 255 ? 255 : b < 0 ? 0 : b;
        
        return (usePound ? '#' : '') + (r << 16 | g << 8 | b).toString(16).padStart(6, '0');
    }

    resizeCharts() {
        Object.values(this.charts).forEach(chart => {
            if (chart && typeof chart.resize === 'function') {
                chart.resize();
            }
        });
    }
}

window.chartManager = new ChartManager();

window.addEventListener('resize', () => {
    if (window.chartManager) {
        window.chartManager.resizeCharts();
    }

});

Chart.register({
    id: 'customBarLabels',
    afterDatasetsDraw(chart, args, opts) {
        if (!chart.options.plugins || chart.options.plugins.customBarLabels !== true) return;
        const data = chart.$labelsData;
        if (!data) return;
        const { ctx } = chart;
        ctx.save();
        ctx.textAlign = 'center';
        ctx.textBaseline = 'bottom';
        ctx.fillStyle = '#111827';
        ctx.font = '11px system-ui, -apple-system, Segoe UI, Roboto';
        const meta = chart.getDatasetMeta(0);
        meta.data.forEach((bar, i) => {
            const p = bar.tooltipPosition();
            const count = data.counts[i] || 0;
            const val = data.values[i] || 0;
            const text1 = String(count);
            const text2 = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(val);
            ctx.fillText(text1, p.x, p.y - 4);
            ctx.fillStyle = '#6b7280';
            ctx.fillText(text2, p.x, p.y - 18);
            ctx.fillStyle = '#111827';
        });
        ctx.restore();
    }
});
