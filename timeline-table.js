class TimelineTableManager {
    constructor() {
        this.currentSort = { column: null, direction: 'asc' };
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
                this.exportToCSV();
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
        
        if (filteredData.length === 0) {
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
        
        tbody.innerHTML = filteredData.map((item, index) => {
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
                            ${this.getStatusText(item.categoria)}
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
        
        this.updateResultsCounter(filteredData.length);
    }

    filterTimeline(filter) {
        document.querySelectorAll('.timeline-filter').forEach(btn => btn.classList.remove('active'));
        document.querySelector(`.timeline-filter[data-filter="${filter}"]`)?.classList.add('active');
        
        if (window.dashboard && window.dashboard.filteredData) {
            this.renderTimeline(window.dashboard.filteredData);
        }
    }

    searchTable(query) {
        const rows = document.querySelectorAll('#tableBody tr');
        const searchTerm = query.toLowerCase().trim();
        
        if (!searchTerm) {
            rows.forEach(row => {
                row.style.display = '';
            });
            return;
        }
        
        let visibleCount = 0;
        rows.forEach(row => {
            const text = row.textContent.toLowerCase();
            const isVisible = text.includes(searchTerm);
            row.style.display = isVisible ? '' : 'none';
            if (isVisible) visibleCount++;
        });
        
        this.updateResultsCounter(visibleCount);
    }

    sortTable(column) {
        if (!window.dashboard || !window.dashboard.filteredData) return;
        
        const direction = this.currentSort.column === column && this.currentSort.direction === 'asc' ? 'desc' : 'asc';
        this.currentSort = { column, direction };
        
        const sortedData = [...window.dashboard.filteredData].sort((a, b) => {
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
        
        window.dashboard.filteredData = sortedData;
        this.renderTable(sortedData);
        
        this.updateSortIndicators(column, direction);
    }

    exportToCSV() {
        if (!window.dashboard || !window.dashboard.filteredData) {
            alert('Nenhum dado disponível para exportação');
            return;
        }
        
        const headers = ['Empresa', 'Contrato', 'Tipo', 'Denominação', 'Início', 'Fim', 'Status', 'Relevância', 'Dias para Vencer'];
        const rows = window.dashboard.filteredData.map(item => [
            item.empresa || '',
            item.contrato || '',
            item.tipo || '',
            item.denominacao || '',
            this.formatDate(item.inicio),
            this.formatDate(item.fim),
            this.getStatusText(item.categoria),
            item.relevancia || '',
            item.diasParaVencer || 0
        ]);
        
        const csv = [headers, ...rows].map(row => 
            row.map(cell => `"${String(cell).replace(/"/g, '""')}"`).join(',')
        ).join('\n');
        
        const bom = '\uFEFF';
        const blob = new Blob([bom + csv], { type: 'text/csv;charset=utf-8;' });
        
        const link = document.createElement('a');
        link.href = URL.createObjectURL(blob);
        link.download = `contratos_${new Date().toISOString().split('T')[0]}.csv`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        
        this.showExportFeedback();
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

    getStatusText(category) {
        const statusMap = {
            'vencidos': 'Vencido',
            '1semana': 'Vence em 1 semana',
            '1mes': 'Vence em 1 mês',
            '2meses': 'Vence em 2 meses',
            '3meses': 'Vence em 3 meses'
        };
        return statusMap[category] || 'Indefinido';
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

    showExportFeedback() {
        const feedback = document.createElement('div');
        feedback.className = 'export-feedback';
        feedback.innerHTML = `
            <i class="fas fa-check-circle"></i>
            <span>Arquivo CSV exportado com sucesso!</span>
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
            window.dashboard.filteredData = [...window.dashboard.originalFilteredData];
            this.renderTable(window.dashboard.filteredData);
        }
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