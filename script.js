class ContractDashboard {
    constructor() {
        this.data = [];
        this.filteredData = [];
        this.originalFilteredData = [];
        this.filters = { type: '', status: '', company: '', relevancia: '' };
        this.applyFiltersDebounced = this.debounce(() => this.applyFilters(), 120);
        this._renderScheduled = false;
        this.init();
        this.initializeModules();
    }

    init() {
        this.bindEvents();
        this.showEmptyState();
    }

    bindEvents() {
        document.getElementById('uploadBtn').addEventListener('click', () => {
            document.getElementById('fileInput').click();
        });
        
        document.getElementById('emptyUploadBtn').addEventListener('click', () => {
            document.getElementById('fileInput').click();
        });

        document.getElementById('fileInput').addEventListener('change', (e) => {
            this.handleFileUpload(e);
        });

        document.getElementById('typeFilter').addEventListener('change', (e) => {
            this.filters.type = e.target.value;
            this.applyFiltersDebounced();
        });

        document.getElementById('statusFilter').addEventListener('change', (e) => {
            this.filters.status = e.target.value;
            this.applyFiltersDebounced();
        });

        document.getElementById('companyFilter').addEventListener('change', (e) => {
            this.filters.company = e.target.value;
            this.applyFiltersDebounced();
        });

        const relevanciaFilterEl = document.getElementById('relevanciaFilter');
        if (relevanciaFilterEl) {
            relevanciaFilterEl.addEventListener('change', (e) => {
                this.filters.relevancia = e.target.value;
                this.applyFiltersDebounced();
            });
        }

        document.getElementById('resetFilters').addEventListener('click', () => {
            this.resetAllFilters();
        });

        document.querySelectorAll('.stat-card').forEach(card => {
            card.addEventListener('click', (e) => {
                this.filterByCard(card.dataset.filter);
            });
        });

        document.querySelectorAll('.filter-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                this.filterByCard(btn.dataset.period);
            });
        });
    }

    showLoading() {
        document.getElementById('loadingState').style.display = 'flex';
        document.getElementById('emptyState').style.display = 'none';
        document.getElementById('dashboardContent').style.display = 'none';
    }

    showEmptyState() {
        document.getElementById('loadingState').style.display = 'none';
        document.getElementById('emptyState').style.display = 'flex';
        document.getElementById('dashboardContent').style.display = 'none';
    }

    showDashboard() {
        document.getElementById('loadingState').style.display = 'none';
        document.getElementById('emptyState').style.display = 'none';
        document.getElementById('dashboardContent').style.display = 'block';
        document.getElementById('dashboardContent').classList.add('fade-in');
    }

    async handleFileUpload(event) {
        const file = event.target.files[0];
        if (!file) return;

        this.showLoading();

        try {
            const data = await this.readExcelFile(file);
            this.processData(data);
            this.showDashboard();
            this.renderAll();
        } catch (error) {
            console.error('Erro ao processar arquivo:', error);
            alert('Erro ao processar o arquivo. Verifique se é um arquivo Excel válido.');
            this.showEmptyState();
        }
    }

    readExcelFile(file) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = (e) => {
                try {
                    const data = new Uint8Array(e.target.result);
                    const workbook = XLSX.read(data, { type: 'array' });
                    const firstSheetName = workbook.SheetNames[0];
                    const worksheet = workbook.Sheets[firstSheetName];
                    const jsonData = XLSX.utils.sheet_to_json(worksheet, { header: 1 });
                    resolve(jsonData);
                } catch (error) {
                    reject(error);
                }
            };
            reader.onerror = reject;
            reader.readAsArrayBuffer(file);
        });
    }

    processData(rawData) {
        const headers = rawData[0];
        const rows = rawData.slice(1);
        
        const columnMap = {
            empresa: headers.findIndex(h => h === 'Empresa'),
            contrato: headers.findIndex(h => h === 'Contrato'),
            denomTipo: headers.findIndex(h => h === 'Denom.tipo contrato'),
            denominacao: headers.findIndex(h => h === 'Denominação do contrato'),
            inicio: headers.findIndex(h => h === 'Início do contrato'),
            fim: headers.findIndex(h => h === 'Fim da validade'),
            status: headers.findIndex(h => h === 'Status atual')
        };

        const relevanciaIdx = this.findColumnIndex(headers, [
            'Relevância avaliação',
            'Relevancia avaliacao',
            'Relevância',
            'Relevancia'
        ]);

        this.data = rows.map(row => {
            const fimValidade = this.parseExcelDate(row[columnMap.fim]);
            const inicioContrato = this.parseExcelDate(row[columnMap.inicio]);
            
            return {
                empresa: row[columnMap.empresa] || '',
                contrato: row[columnMap.contrato] || '',
                denomTipo: row[columnMap.denomTipo] || '',
                denominacao: row[columnMap.denominacao] || '',
                inicio: inicioContrato,
                fim: fimValidade,
                status: row[columnMap.status] || '',
                relevancia: relevanciaIdx >= 0 ? String(row[relevanciaIdx] || '').trim() : '',
                tipo: this.extractFirstWord(row[columnMap.denomTipo] || ''),
                diasParaVencer: this.calculateDaysToExpire(fimValidade),
                categoria: this.categorizeByExpiration(fimValidade)
            };
        }).filter(item => item.contrato && item.fim);

        this.filteredData = [...this.data];
        this.updateFilters();
    }

    parseExcelDate(excelDate) {
        if (!excelDate) return null;
        
        if (typeof excelDate === 'string') {
            return new Date(excelDate);
        }
        
        if (typeof excelDate === 'number') {
            const excelEpoch = new Date(1899, 11, 30);
            return new Date(excelEpoch.getTime() + excelDate * 24 * 60 * 60 * 1000);
        }
        
        if (excelDate instanceof Date) {
            return excelDate;
        }
        
        return null;
    }

    extractFirstWord(denomTipo) {
        return denomTipo.split(' - ')[0].trim();
    }

    calculateDaysToExpire(endDate) {
        if (!endDate) return null;
        const today = new Date();
        const diffTime = endDate - today;
        return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    }

    categorizeByExpiration(endDate) {
        const days = this.calculateDaysToExpire(endDate);
        if (days < 0) return 'vencidos';
        if (days <= 7) return '1semana';
        if (days <= 30) return '1mes';
        if (days <= 60) return '2meses';
        return '3meses';
    }

    updateFilters() {
        const types = [...new Set(this.data.map(item => item.tipo))].sort();
        const typeSelect = document.getElementById('typeFilter');
        
        typeSelect.innerHTML = '<option value="all">Todos os Tipos</option>';
        
        types.forEach(type => {
            const option = document.createElement('option');
            option.value = type;
            option.textContent = type;
            typeSelect.appendChild(option);
        });

        const companies = [...new Set(this.data.map(item => item.empresa))].sort();
        const companySelect = document.getElementById('companyFilter');
        
        companySelect.innerHTML = '<option value="all">Todas as Empresas</option>';
        
        companies.forEach(company => {
            const option = document.createElement('option');
            option.value = company;
            option.textContent = company;
            companySelect.appendChild(option);
        });

        const relevancias = [...new Set(this.data.map(item => item.relevancia).filter(v => v && v.trim() !== ''))].sort();
        const relevanciaSelect = document.getElementById('relevanciaFilter');
        if (relevanciaSelect) {
            relevanciaSelect.innerHTML = '<option value="all">Todas</option>';
            relevancias.forEach(val => {
                const option = document.createElement('option');
                option.value = val;
                option.textContent = val;
                relevanciaSelect.appendChild(option);
            });
        }
    }

    filterByCard(filterType) {
        document.querySelectorAll('.stat-card').forEach(card => {
            card.classList.remove('active');
        });

        document.querySelector(`[data-filter="${filterType}"]`).classList.add('active');

        switch(filterType) {
            case 'all':
                this.filteredData = [...this.data];
                break;
            case 'vencidos':
                this.filteredData = this.data.filter(item => item.categoria === 'vencidos');
                break;
            case '30dias':
                this.filteredData = this.data.filter(item => 
                    item.diasParaVencer <= 30 && item.diasParaVencer >= 0
                );
                break;
            case 'ativos':
                this.filteredData = this.data.filter(item => item.diasParaVencer > 30);
                break;
        }

        document.getElementById('typeFilter').value = 'all';
        document.getElementById('statusFilter').value = 'all';
        document.getElementById('companyFilter').value = 'all';

        this.renderCharts();
        this.renderTimeline();
        this.renderTable();
    }

    resetAllFilters() {
        document.getElementById('typeFilter').value = 'all';
        document.getElementById('statusFilter').value = 'all';
        document.getElementById('companyFilter').value = 'all';
        
        document.querySelectorAll('.stat-card').forEach(card => {
            card.classList.remove('active');
        });
        
        document.querySelectorAll('.filter-btn').forEach(btn => {
            btn.classList.remove('active');
        });
        
        this.filters = {
            type: null,
            status: null,
            company: null,
            relevancia: null
        };
        
        this.applyFilters();
    }

    applyFilters() {
        this.filteredData = this.data.filter(item => {
            const typeMatch = !this.filters.type || this.filters.type === 'all' || item.tipo === this.filters.type;
            const statusMatch = !this.filters.status || this.filters.status === 'all' || item.categoria === this.filters.status;
            const companyMatch = !this.filters.company || this.filters.company === 'all' || item.empresa === this.filters.company;
            const relevanciaMatch = !this.filters.relevancia || this.filters.relevancia === 'all' || item.relevancia === this.filters.relevancia;
            
            return typeMatch && statusMatch && companyMatch && relevanciaMatch;
        });
        
        this.originalFilteredData = [...this.filteredData];
        
        document.querySelectorAll('.stat-card').forEach(card => {
            card.classList.remove('active');
        });
        
        this.scheduleRender();
    }

    debounce(fn, delay) {
        let timer = null;
        return (...args) => {
            clearTimeout(timer);
            timer = setTimeout(() => fn.apply(this, args), delay);
        };
    }

    scheduleRender() {
        if (this._renderScheduled) return;
        this._renderScheduled = true;
        requestAnimationFrame(() => {
            this._renderScheduled = false;
            this.renderAll();
        });
    }

    renderAll() {
        this.renderStats();
        this.renderCharts();
        this.renderTimeline();
        this.renderTable();
    }

    renderCharts() {
        if (window.chartManager) {
            window.chartManager.renderCharts(this.filteredData);
        }
    }

    renderTimeline() {
        if (window.timelineTableManager) {
            window.timelineTableManager.renderTimeline(this.filteredData);
        }
    }

    renderTable() {
        if (window.timelineTableManager) {
            window.timelineTableManager.renderTable(this.filteredData);
        }
    }

    renderStats() {
        const counts = this.filteredData.reduce((acc, item) => {
            acc.total++;
            if (item.categoria === 'vencidos') acc.expired++;
            else if (item.diasParaVencer <= 30 && item.diasParaVencer >= 0) acc.soonExpiring++;
            else if (item.diasParaVencer > 30) acc.active++;
            return acc;
        }, { total: 0, expired: 0, soonExpiring: 0, active: 0 });

        document.getElementById('totalContractsCard').textContent = counts.total;
        document.getElementById('expiredContractsCard').textContent = counts.expired;
        document.getElementById('soonExpiringCard').textContent = counts.soonExpiring;
        document.getElementById('activeContractsCard').textContent = counts.active;
    }

    findColumnIndex(headers, variants) {
        const normalized = headers.map(h => this.normalizeHeader(String(h || '')));
        for (const v of variants) {
            const idx = normalized.indexOf(this.normalizeHeader(v));
            if (idx !== -1) return idx;
        }
        return -1;
    }

    normalizeHeader(str) {
        return str
            .toLowerCase()
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .replace(/[^a-z0-9 ]/g, '')
            .replace(/\s+/g, ' ') // collapse spaces
            .trim();
    }

    destroyCharts() {
        if (window.chartManager) {
            window.chartManager.destroyCharts();
        }
    }

    initializeModules() {
        if (typeof ChartManager !== 'undefined') {
            window.chartManager = new ChartManager();
        }
        
        if (typeof TimelineTableManager !== 'undefined') {
            window.timelineTableManager = new TimelineTableManager();
        }
    }
}

document.addEventListener('DOMContentLoaded', () => {
    window.dashboard = new ContractDashboard();
    window.dashboard.initializeModules();
});