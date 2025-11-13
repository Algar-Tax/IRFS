// Dashboard de Contratos - Sistema de Gestão de Contratos
class ContractDashboard {
    constructor() {
        this.data = [];
        this.filteredData = [];
        this.originalFilteredData = [];
        this.filters = { type: '', status: '', company: '' };
        this.init();
        this.initializeModules();
    }

    init() {
        this.bindEvents();
        this.showEmptyState();
    }

    bindEvents() {
        // Upload handlers
        document.getElementById('uploadBtn').addEventListener('click', () => {
            document.getElementById('fileInput').click();
        });
        
        document.getElementById('emptyUploadBtn').addEventListener('click', () => {
            document.getElementById('fileInput').click();
        });

        document.getElementById('fileInput').addEventListener('change', (e) => {
            this.handleFileUpload(e);
        });

        // Filter handlers
        document.getElementById('typeFilter').addEventListener('change', (e) => {
            this.filters.type = e.target.value;
            this.applyFilters();
        });

        document.getElementById('statusFilter').addEventListener('change', (e) => {
            this.filters.status = e.target.value;
            this.applyFilters();
        });

        document.getElementById('companyFilter').addEventListener('change', (e) => {
            this.filters.company = e.target.value;
            this.applyFilters();
        });

        // Reset filters
        document.getElementById('resetFilters').addEventListener('click', () => {
            this.resetAllFilters();
        });

        // Stats card filters
        document.querySelectorAll('.stat-card').forEach(card => {
            card.addEventListener('click', (e) => {
                this.filterByCard(card.dataset.filter);
            });
        });

        // Period filter buttons
        document.querySelectorAll('.filter-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                // Remove active class from all buttons
                document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
                // Add active class to clicked button
                btn.classList.add('active');
                // Apply filter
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

        // Mapear índices das colunas
        const columnMap = {
            empresa: headers.findIndex(h => h === 'Empresa'),
            contrato: headers.findIndex(h => h === 'Contrato'),
            denomTipo: headers.findIndex(h => h === 'Denom.tipo contrato'),
            denominacao: headers.findIndex(h => h === 'Denominação do contrato'),
            inicio: headers.findIndex(h => h === 'Início do contrato'),
            fim: headers.findIndex(h => h === 'Fim da validade'),
            status: headers.findIndex(h => h === 'Status atual')
        };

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
        
        // Se já é uma string de data
        if (typeof excelDate === 'string') {
            return new Date(excelDate);
        }
        
        // Se é um número serial do Excel
        if (typeof excelDate === 'number') {
            // Excel epoch: 1 de janeiro de 1900 (mas considera 1900 como ano bissexto erroneamente)
            const excelEpoch = new Date(1899, 11, 30); // 30 de dezembro de 1899
            return new Date(excelEpoch.getTime() + excelDate * 24 * 60 * 60 * 1000);
        }
        
        // Se é um objeto Date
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
        // Atualizar filtros de tipo
        const types = [...new Set(this.data.map(item => item.tipo))].sort();
        const typeSelect = document.getElementById('typeFilter');
        
        // Limpar opções exceto a primeira (Todos)
        typeSelect.innerHTML = '<option value="all">Todos os Tipos</option>';
        
        types.forEach(type => {
            const option = document.createElement('option');
            option.value = type;
            option.textContent = type;
            typeSelect.appendChild(option);
        });

        // Atualizar filtros de empresa
        const companies = [...new Set(this.data.map(item => item.empresa))].sort();
        const companySelect = document.getElementById('companyFilter');
        
        companySelect.innerHTML = '<option value="all">Todas as Empresas</option>';
        
        companies.forEach(company => {
            const option = document.createElement('option');
            option.value = company;
            option.textContent = company;
            companySelect.appendChild(option);
        });
    }

    filterByCard(filterType) {
        // Remove active class from all cards
        document.querySelectorAll('.stat-card').forEach(card => {
            card.classList.remove('active');
        });

        // Add active class to clicked card
        document.querySelector(`[data-filter="${filterType}"]`).classList.add('active');

        // Apply filter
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

        // Reset sidebar filters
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
        
        // Remove active class from all stat cards
        document.querySelectorAll('.stat-card').forEach(card => {
            card.classList.remove('active');
        });
        
        // Remove active class from all filter buttons
        document.querySelectorAll('.filter-btn').forEach(btn => {
            btn.classList.remove('active');
        });
        
        // Reset filters object
        this.filters = {
            type: null,
            status: null,
            company: null
        };
        
        this.applyFilters();
    }

    applyFilters() {
        this.filteredData = this.data.filter(item => {
            const typeMatch = !this.filters.type || this.filters.type === 'all' || item.tipo === this.filters.type;
            const statusMatch = !this.filters.status || this.filters.status === 'all' || item.categoria === this.filters.status;
            const companyMatch = !this.filters.company || this.filters.company === 'all' || item.empresa === this.filters.company;
            
            return typeMatch && statusMatch && companyMatch;
        });
        
        // Manter cópia dos dados filtrados originais para referência
        this.originalFilteredData = [...this.filteredData];
        
        // Remove active class from stat cards when using sidebar filters
        document.querySelectorAll('.stat-card').forEach(card => {
            card.classList.remove('active');
        });
        
        this.renderAll();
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
        const total = this.filteredData.length;
        const expired = this.filteredData.filter(item => item.categoria === 'vencidos').length;
        const soonExpiring = this.filteredData.filter(item => item.diasParaVencer <= 30 && item.diasParaVencer >= 0).length;
        const active = this.filteredData.filter(item => item.diasParaVencer > 30).length;
        
        document.getElementById('totalContractsCard').textContent = total;
        document.getElementById('expiredContractsCard').textContent = expired;
        document.getElementById('soonExpiringCard').textContent = soonExpiring;
        document.getElementById('activeContractsCard').textContent = active;
    }

    // Método para destruir gráficos quando necessário
    destroyCharts() {
        if (window.chartManager) {
            window.chartManager.destroyCharts();
        }
    }

    // Método para integração com módulos externos
    initializeModules() {
        // Inicializar ChartManager
        if (typeof ChartManager !== 'undefined') {
            window.chartManager = new ChartManager();
        }
        
        // Inicializar TimelineTableManager
        if (typeof TimelineTableManager !== 'undefined') {
            window.timelineTableManager = new TimelineTableManager();
        }
    }
}

// Inicializar dashboard quando a página carregar
document.addEventListener('DOMContentLoaded', () => {
    window.dashboard = new ContractDashboard();
    window.dashboard.initializeModules();
});