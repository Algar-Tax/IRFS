class TimelineTableManager {
    constructor() {
        this.currentSort = { column: null, direction: 'asc' };
        this.pageSize = 100;
        this.currentPage = 1;
        this.filteredTableData = null;
        this.bindEvents();
    }

    bindEvents() {
        document.querySelectorAll('.timeline-filter').forEach(btn => {
            btn.addEventListener('click', (e) => {
                this.filterTimeline(e.target.dataset.filter);
            });
        });

        const searchInput = document.getElementById('searchInput');
        if (searchInput) {
            searchInput.addEventListener('input', (e) => {
                this.searchTable(e.target.value);
            });
        }

        document.querySelectorAll('th[data-sort]').forEach(th => {
            th.addEventListener('click', (e) => {
                this.sortTable(e.target.dataset.sort);
            });
        });

        const exportBtn = document.getElementById('exportBtn');
        if (exportBtn) {
            exportBtn.addEventListener('click', () => {
                this.exportToExcel();
            });
        }
    }

    renderTimeline(filteredData) {
        const container = document.getElementById('timelineContainer');
        if (!container) return;
        
        const filter = document.querySelector('.timeline-filter.active')?.dataset.filter || 'all';
        
        let timelineData = [...filteredData];
        
        if (filter === 'active') {
            timelineData = timelineData.filter(item => item.diasParaVencer > 0);
        } else if (filter === 'expiring') {
            timelineData = timelineData.filter(item => item.diasParaVencer <= 30 && item.diasParaVencer >= 0);
        } else if (filter === 'expired') {
            timelineData = timelineData.filter(item => item.diasParaVencer < 0);
        }
        
        timelineData.sort((a, b) => {
            if (a.fim && b.fim) {
                return new Date(a.fim) - new Date(b.fim);
            }
            return 0;
        });
        
        const displayData = timelineData.slice(0, 20);
        
        if (displayData.length === 0) {
            container.innerHTML = `
                <div class="timeline-empty">
                    <i class="fas fa-calendar-times"></i>
                    <p>Nenhum contrato encontrado para este filtro</p>
                </div>
            `;
            return;
        }
        
        container.innerHTML = displayData.map(item => {
            const statusClass = this.getTimelineStatusClass(item);
            const urgencyIcon = this.getUrgencyIcon(item.diasParaVencer);
            
            return `
                <div class="timeline-item ${statusClass}">
                    <div class="timeline-marker">
                        <i class="${urgencyIcon}"></i>
                    </div>
                    <div class="timeline-content">
                        <div class="timeline-header">
                            <strong class="timeline-title">${this.truncateText(item.tipo, 30)}</strong>
                            <span class="timeline-days">${this.formatDaysText(item.diasParaVencer)}</span>
                        </div>
                        <div class="timeline-body">
                            <p class="timeline-description">${this.truncateText(item.denominacao, 60)}</p>
                            <div class="timeline-meta">
                                <span class="timeline-company">
                                    <i class="fas fa-building"></i> ${item.empresa}
                                </span>
                                <span class="timeline-date">
                                    <i class="fas fa-calendar"></i> ${this.formatDate(item.fim)}
                                </span>
                            </div>
                        </div>
                    </div>
                </div>
            `;
        }).join('');
    }

    renderTable(filteredData) {
        const tbody = document.getElementById('tableBody');
        if (!tbody) return;
        const baseData = this.filteredTableData ? this.filteredTableData : filteredData;
        if (!baseData || baseData.length === 0) {
            tbody.innerHTML = `
                <tr>
                    <td colspan="8" class="table-empty">
                        <i class="fas fa-search"></i>
                        <p>Nenhum contrato encontrado</p>
                    </td>
                </tr>
            `;
            return;
        }
        const start = (this.currentPage - 1) * this.pageSize;
        const end = start + this.pageSize;
        const pageItems = baseData.slice(start, end);
        
        tbody.innerHTML = pageItems.map((item, index) => {
            const rowClass = index % 2 === 0 ? 'table-row-even' : 'table-row-odd';
            const urgencyClass = this.getUrgencyClass(item.diasParaVencer);
            
            return `
                <tr class="${rowClass} ${urgencyClass}">
                    <td class="table-cell-company">
                        <span class="company-name">${item.empresa}</span>
                    </td>
                    <td class="table-cell-contract">
                        <span class="contract-number">${item.contrato}</span>
                    </td>
                    <td class="table-cell-type">
                        <span class="contract-type">${item.tipo}</span>
                    </td>
                    <td class="table-cell-description" title="${item.denominacao}">
                        <span class="description-text">${this.truncateText(item.denominacao, 50)}</span>
                    </td>
                    <td class="table-cell-date">
                        <span class="date-text">${this.formatDate(item.inicio)}</span>
                    </td>
                    <td class="table-cell-date">
                        <span class="date-text">${this.formatDate(item.fim)}</span>
                    </td>
                    <td class="table-cell-status">
                        <span class="status-badge ${this.getStatusClass(item.categoria)}">
                            ${this.getStatusText(item.categoria, item.diasParaVencer)}
                        </span>
                    </td>
                    <td class="table-cell-days">
                        <span class="days-text ${this.getDaysClass(item.diasParaVencer)}">
                            ${item.diasParaVencer}
                        </span>
                    </td>
                </tr>
            `;
        }).join('');
        
        this.updateResultsCounter(baseData.length);
        this.renderPagination(baseData.length);
    }

    filterTimeline(filter) {
        document.querySelectorAll('.timeline-filter').forEach(btn => btn.classList.remove('active'));
        document.querySelector(`.timeline-filter[data-filter="${filter}"]`)?.classList.add('active');
        
        if (window.dashboard && window.dashboard.filteredData) {
            this.renderTimeline(window.dashboard.filteredData);
        }
    }

    searchTable(query) {
        const searchTerm = String(query || '').toLowerCase().trim();
        this.currentPage = 1;
        if (!window.dashboard || !window.dashboard.filteredData) return;
        if (!searchTerm) {
            this.filteredTableData = null;
            this.renderTable(window.dashboard.filteredData);
            return;
        }
        const base = window.dashboard.filteredData;
        const filtered = base.filter(item => {
            const text = [
                item.empresa,
                item.contrato,
                item.tipo,
                item.denominacao,
                item.relevancia,
                item.categoria
            ].map(v => String(v || '').toLowerCase()).join(' ');
            return text.includes(searchTerm);
        });
        this.filteredTableData = filtered;
        this.renderTable(window.dashboard.filteredData);
    }

    sortTable(column) {
        if (!window.dashboard || !window.dashboard.filteredData) return;
        
        const direction = this.currentSort.column === column && this.currentSort.direction === 'asc' ? 'desc' : 'asc';
        this.currentSort = { column, direction };
        
        const base = this.filteredTableData ? this.filteredTableData : window.dashboard.filteredData;
        const sortedData = [...base].sort((a, b) => {
            let aVal = a[column];
            let bVal = b[column];
            
            if (column === 'inicio' || column === 'fim') {
                aVal = new Date(aVal);
                bVal = new Date(bVal);
            } else if (column === 'diasParaVencer') {
                aVal = parseInt(aVal) || 0;
                bVal = parseInt(bVal) || 0;
            } else {
                aVal = String(aVal || '').toLowerCase();
                bVal = String(bVal || '').toLowerCase();
            }
            
            let comparison = 0;
            if (aVal > bVal) comparison = 1;
            else if (aVal < bVal) comparison = -1;
            
            return direction === 'asc' ? comparison : -comparison;
        });
        
        this.filteredTableData = sortedData;
        this.renderTable(window.dashboard.filteredData);
        
        this.updateSortIndicators(column, direction);
    }

    exportToExcel() {
        if (!window.dashboard || !window.dashboard.filteredData || !window.dashboard.rawHeaders) {
            alert('Nenhum dado disponível para exportação');
            return;
        }
        const headers = window.dashboard.rawHeaders.map(h => String(h || ''));
        const base = this.filteredTableData ? this.filteredTableData : window.dashboard.filteredData;
        const rows = base.map(item => {
            const out = new Array(headers.length);
            const src = Array.isArray(item.rawRow) ? item.rawRow : [];
            for (let i = 0; i < headers.length; i++) {
                out[i] = src[i] !== undefined ? src[i] : '';
            }
            return out;
        });
        const extraHeaders = ['Tipo (classificado)', 'Dias para Vencer', 'Status (sistema)'];
        const aoa = [headers.concat(extraHeaders), ...rows.map((r, idx) => {
            const it = base[idx];
            const tipo = it.tipo || '';
            const dias = (typeof it.diasParaVencer === 'number') ? it.diasParaVencer : (parseInt(it.diasParaVencer) || 0);
            const status = this.getStatusText(it.categoria, it.diasParaVencer);
            return r.concat([tipo, dias, status]);
        })];
        const ws = XLSX.utils.aoa_to_sheet(aoa);
        const contratoIdx = window.dashboard.findColumnIndex(headers, ['Contrato']);
        if (contratoIdx >= 0) {
            for (let r = 1; r < aoa.length; r++) {
                const addr = XLSX.utils.encode_cell({ r, c: contratoIdx });
                const val = aoa[r][contratoIdx];
                ws[addr] = { t: 's', v: String(val) };
            }
        }
        const diasIdx = headers.length + 1;
        for (let r = 1; r < aoa.length; r++) {
            const addr = XLSX.utils.encode_cell({ r, c: diasIdx });
            const val = aoa[r][diasIdx];
            ws[addr] = { t: 'n', v: Number(val) };
        }
        const excelEpoch = new Date(Date.UTC(1899, 11, 30)).getTime();
        const msPerDay = 24 * 60 * 60 * 1000;
        const dateVariants = [
            ['Início do contrato','Inicio do contrato'],
            ['Fim da validade','Fim da validade'],
            ['Rescisão em','Rescisao em'],
            ['Rescisão ativada em','Rescisao ativada em'],
            ['1º fim do contrato','1o fim do contrato'],
            ['Ativ.desde','Ativ.desde'],
            ['Fluxo fin.a partir','Fluxo fin.a partir']
        ];
        dateVariants.forEach(vars => {
            const idx = window.dashboard.findColumnIndex(headers, vars);
            if (idx >= 0) {
                for (let r = 1; r < aoa.length; r++) {
                    const addr = XLSX.utils.encode_cell({ r, c: idx });
                    const val = aoa[r][idx];
                    if (val instanceof Date) {
                        const serial = (val.getTime() - excelEpoch) / msPerDay;
                        ws[addr] = { t: 'n', v: serial, z: 'dd/mm/yyyy' };
                    } else if (typeof val === 'number') {
                        ws[addr] = { t: 'n', v: val, z: 'dd/mm/yyyy' };
                    } else if (typeof val === 'string') {
                        const d = new Date(val);
                        if (!isNaN(d)) {
                            const serial = (d.getTime() - excelEpoch) / msPerDay;
                            ws[addr] = { t: 'n', v: serial, z: 'dd/mm/yyyy' };
                        }
                    }
                }
            }
        });
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, 'Contratos');
        XLSX.writeFile(wb, `contratos_${new Date().toISOString().split('T')[0]}.xlsx`);
        this.showExportFeedback(true);
    }

    formatDate(date) {
        if (!date) return 'N/A';
        try {
            return new Date(date).toLocaleDateString('pt-BR');
        } catch {
            return 'Data inválida';
        }
    }

    truncateText(text, length) {
        if (!text) return '';
        return text.length > length ? text.substring(0, length) + '...' : text;
    }

    getStatusClass(category) {
        const statusMap = {
            'vencidos': 'status-expired',
            '1semana': 'status-warning',
            '1mes': 'status-caution',
            '2meses': 'status-normal',
            '3meses': 'status-normal'
        };
        return statusMap[category] || 'status-unknown';
    }

    getStatusText(category, days) {
        if (category === 'vencidos') return 'Vencido';
        if (category === '1mes') return 'Vence até 30 dias';
        if (category === '2meses') return 'Vence em 30–60 dias';
        if (category === '3meses') {
            const m = Math.max(4, Math.ceil((parseInt(days) || 0) / 30));
            return `Mais de 3 meses (${m} meses)`;
        }
        return 'Indefinido';
    }

    getTimelineStatusClass(item) {
        if (item.diasParaVencer < 0) return 'timeline-expired';
        if (item.diasParaVencer <= 7) return 'timeline-critical';
        if (item.diasParaVencer <= 30) return 'timeline-warning';
        return 'timeline-normal';
    }

    getUrgencyIcon(days) {
        if (days < 0) return 'fas fa-exclamation-triangle';
        if (days <= 7) return 'fas fa-clock';
        if (days <= 30) return 'fas fa-calendar-alt';
        return 'fas fa-calendar-check';
    }

    getUrgencyClass(days) {
        if (days < 0) return 'urgency-expired';
        if (days <= 7) return 'urgency-critical';
        if (days <= 30) return 'urgency-warning';
        return 'urgency-normal';
    }

    getDaysClass(days) {
        if (days < 0) return 'days-expired';
        if (days <= 7) return 'days-critical';
        if (days <= 30) return 'days-warning';
        return 'days-normal';
    }

    formatDaysText(days) {
        if (days < 0) return `${Math.abs(days)} dias atrás`;
        if (days === 0) return 'Vence hoje';
        if (days === 1) return '1 dia';
        return `${days} dias`;
    }

    updateSortIndicators(column, direction) {
        document.querySelectorAll('th[data-sort]').forEach(th => {
            th.classList.remove('sort-asc', 'sort-desc');
            const icon = th.querySelector('.sort-icon');
            if (icon) icon.remove();
        });
        
        const th = document.querySelector(`th[data-sort="${column}"]`);
        if (th) {
            th.classList.add(`sort-${direction}`);
            const icon = document.createElement('i');
            icon.className = `fas fa-sort-${direction === 'asc' ? 'up' : 'down'} sort-icon`;
            th.appendChild(icon);
        }
    }

    updateResultsCounter(count) {
        const counter = document.getElementById('resultsCounter');
        if (counter) {
            counter.textContent = `${count} resultado${count !== 1 ? 's' : ''} encontrado${count !== 1 ? 's' : ''}`;
        }
    }

    showExportFeedback(isExcel) {
        const feedback = document.createElement('div');
        feedback.className = 'export-feedback';
        feedback.innerHTML = `
            <i class="fas fa-check-circle"></i>
            <span>Arquivo ${isExcel ? 'Excel' : 'CSV'} exportado com sucesso!</span>
        `;
        
        document.body.appendChild(feedback);
        
        setTimeout(() => {
            feedback.classList.add('show');
        }, 100);
        
        setTimeout(() => {
            feedback.classList.remove('show');
            setTimeout(() => {
                document.body.removeChild(feedback);
            }, 300);
        }, 3000);
    }

    clearSearch() {
        const searchInput = document.getElementById('searchInput');
        if (searchInput) {
            searchInput.value = '';
            this.searchTable('');
        }
    }

    resetSort() {
        this.currentSort = { column: null, direction: 'asc' };
        this.updateSortIndicators('', '');
        
        if (window.dashboard && window.dashboard.originalFilteredData) {
            this.filteredTableData = null;
            this.currentPage = 1;
            this.renderTable(window.dashboard.filteredData);
        }
    }
    renderPagination(total) {
        const container = document.getElementById('paginationControls');
        if (!container) return;
        const pages = Math.max(1, Math.ceil(total / this.pageSize));
        if (this.currentPage > pages) this.currentPage = pages;
        const html = [];
        html.push(`<button class="btn-secondary" data-page="prev">Anterior</button>`);
        html.push(`<span class="page-indicator">${this.currentPage} / ${pages}</span>`);
        html.push(`<button class="btn-secondary" data-page="next">Próxima</button>`);
        container.innerHTML = html.join('');
        const prev = container.querySelector('[data-page="prev"]');
        const next = container.querySelector('[data-page="next"]');
        if (prev) prev.onclick = () => { if (this.currentPage > 1) { this.currentPage--; this.renderTable(window.dashboard.filteredData); } };
        if (next) next.onclick = () => { if (this.currentPage < pages) { this.currentPage++; this.renderTable(window.dashboard.filteredData); } };
    }
}

window.timelineTableManager = new TimelineTableManager();

const exportStyles = document.createElement('style');
exportStyles.textContent = `
    .export-feedback {
        position: fixed;
        top: 20px;
        right: 20px;
        background: #059669;
        color: white;
        padding: 12px 20px;
        border-radius: 8px;
        box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
        display: flex;
        align-items: center;
        gap: 8px;
        transform: translateX(100%);
        transition: transform 0.3s ease;
        z-index: 10000;
        font-weight: 500;
    }
    
    .export-feedback.show {
        transform: translateX(0);
    }
    
    .export-feedback i {
        font-size: 16px;
    }
`;
document.head.appendChild(exportStyles);
