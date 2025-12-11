(function() {
    const vscode = acquireVsCodeApi();
    
    // Default excluded objects for configuration-only migrations
    const DEFAULT_EXCLUDED_OBJECTS = [
        'Account',
        'Order',
        'OrderItem',
        'Opportunity',
        'Quote',
        'SBQQ__Quote__c',
        'SBQQ__QuoteLine__c',
        'Contract',
        'SBQQ__Subscription__c',
        'Asset'
    ];
    
    let currentConfig = {
        selectedPhases: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11],
        completedPhases: [],
        includeProduct2: false,
        sourceOrg: { username: '', instanceUrl: '' },
        targetOrg: { username: '', instanceUrl: '' },
        operation: 'Upsert',
        modifiedSince: '',
        customFilters: [],
        excludedObjects: DEFAULT_EXCLUDED_OBJECTS,
        outputDir: 'cpq-config-only-migration'
    };
    
    let phaseDefinitions = [];
    let orgList = [];
    let pendingPhaseAction = null; // { phaseNumber, simulation }
    
    // Initialize
    document.addEventListener('DOMContentLoaded', () => {
        setupEventListeners();
        setupCollapsibleSections();
        setupModal();
        renderExcludedObjects(); // Initialize excluded objects UI
        requestPhaseDefinitions();
        requestOrgList();
        requestSavedConfigs();
        // Check for existing phase files after a short delay to ensure outputDir is set
        setTimeout(() => {
            checkPhaseFiles();
        }, 500);
    });
    
    function setupModal() {
        const modal = document.getElementById('confirm-modal');
        const cancelButton = document.getElementById('modal-cancel');
        const confirmButton = document.getElementById('modal-confirm');
        
        // Cancel button
        cancelButton.addEventListener('click', () => {
            hideConfirmModal();
        });
        
        // Confirm button
        confirmButton.addEventListener('click', () => {
            if (pendingPhaseAction) {
                runIndividualPhase(pendingPhaseAction.phaseNumber, pendingPhaseAction.simulation);
            }
        });
        
        // Close modal when clicking outside
        modal.addEventListener('click', (e) => {
            if (e.target === modal) {
                hideConfirmModal();
            }
        });
        
        // Close modal with Escape key
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && modal.classList.contains('show')) {
                hideConfirmModal();
            }
        });
    }
    
    function setupCollapsibleSections() {
        // Set up collapsible sections
        const sectionHeaders = document.querySelectorAll('.section-header');
        sectionHeaders.forEach(header => {
            header.addEventListener('click', () => {
                const section = header.closest('.section');
                section.classList.toggle('collapsed');
            });
        });
        
        // Load saved collapse state from localStorage
        sectionHeaders.forEach(header => {
            const sectionId = header.getAttribute('data-section');
            const savedState = localStorage.getItem(`section-${sectionId}-collapsed`);
            if (savedState === 'true') {
                const section = header.closest('.section');
                section.classList.add('collapsed');
            }
        });
        
        // Save collapse state to localStorage when toggled
        sectionHeaders.forEach(header => {
            header.addEventListener('click', () => {
                const section = header.closest('.section');
                const sectionId = header.getAttribute('data-section');
                const isCollapsed = section.classList.contains('collapsed');
                localStorage.setItem(`section-${sectionId}-collapsed`, isCollapsed.toString());
            });
        });
    }
    
    function setupEventListeners() {
        // Phase selection
        document.getElementById('include-product2').addEventListener('change', (e) => {
            currentConfig.includeProduct2 = e.target.checked;
            updateProduct2Warning();
            updateExcludedObjectsForProduct2();
            requestPhaseDefinitions();
        });
        
        // Org selection
        document.getElementById('source-org-select').addEventListener('change', (e) => {
            const alias = e.target.value;
            if (alias) {
                vscode.postMessage({ command: 'getOrgDetails', alias, type: 'source' });
            }
        });
        
        document.getElementById('target-org-select').addEventListener('change', (e) => {
            const alias = e.target.value;
            if (alias) {
                vscode.postMessage({ command: 'getOrgDetails', alias, type: 'target' });
            }
        });
        
        document.getElementById('refresh-orgs').addEventListener('click', () => {
            requestOrgList();
        });
        
        // Manual org entry
        ['source', 'target'].forEach(type => {
            document.getElementById(`${type}-org-username`).addEventListener('input', updateOrgConfig);
            document.getElementById(`${type}-org-instance-url`).addEventListener('input', updateOrgConfig);
            document.getElementById(`${type}-org-access-token`).addEventListener('input', updateOrgConfig);
        });
        
        // DML operation
        document.getElementById('dml-operation').addEventListener('change', (e) => {
            currentConfig.operation = e.target.value;
        });
        
        // Modified since
        document.getElementById('modified-since').addEventListener('change', (e) => {
            currentConfig.modifiedSince = e.target.value;
        });
        
        // Output directory
        document.getElementById('output-dir').addEventListener('input', (e) => {
            currentConfig.outputDir = e.target.value;
            checkPhaseFiles();
        });
        
        // Excluded objects
        document.getElementById('excluded-objects').addEventListener('input', (e) => {
            updateExcludedObjects();
        });
        
        // Actions
        document.getElementById('generate-files').addEventListener('click', () => {
            generateFiles(false);
        });
        
        // Configuration management
        document.getElementById('save-config').addEventListener('click', () => {
            const name = document.getElementById('config-name').value.trim();
            if (name) {
                currentConfig.configName = name;
                vscode.postMessage({ command: 'saveConfig', config: currentConfig });
            } else {
                vscode.postMessage({ command: 'showError', message: 'Please enter a configuration name' });
            }
        });
        
        // Update config name when typing
        document.getElementById('config-name').addEventListener('input', (e) => {
            currentConfig.configName = e.target.value.trim();
        });
        
        document.getElementById('load-config').addEventListener('change', (e) => {
            const name = e.target.value;
            if (name) {
                // Populate the config name field
                document.getElementById('config-name').value = name;
                vscode.postMessage({ command: 'loadConfig', name });
            }
        });
        
        document.getElementById('delete-config').addEventListener('click', () => {
            const name = document.getElementById('load-config').value;
            if (name) {
                vscode.postMessage({ command: 'deleteConfig', name });
            }
        });
        
        document.getElementById('export-config').addEventListener('click', () => {
            vscode.postMessage({ command: 'exportConfig', config: currentConfig });
        });
        
        document.getElementById('import-config').addEventListener('click', () => {
            const json = prompt('Paste JSON configuration:');
            if (json) {
                vscode.postMessage({ command: 'importConfig', json });
            }
        });
        
        // Custom filters
        document.getElementById('add-filter').addEventListener('click', () => {
            addCustomFilter();
        });
        
        // Clear output
    }
    
    function requestPhaseDefinitions() {
        vscode.postMessage({ command: 'getPhaseDefinitions', includeProduct2: currentConfig.includeProduct2 });
    }
    
    function requestOrgList() {
        vscode.postMessage({ command: 'getOrgList' });
    }
    
    function requestSavedConfigs() {
        vscode.postMessage({ command: 'listConfigs' });
    }
    
    function checkPhaseFiles() {
        if (currentConfig.outputDir) {
            vscode.postMessage({ command: 'checkPhaseFiles', outputDir: currentConfig.outputDir });
        }
    }
    
    function updateGenerateButtonText(hasFiles) {
        const button = document.getElementById('generate-files');
        if (button) {
            button.textContent = hasFiles ? 'Regenerate Migration Phases' : 'Generate Migration Phases';
        }
    }
    
    function toggleRunPhasesSection(hasFiles) {
        const section = document.getElementById('run-individual-phases-section');
        if (section) {
            if (hasFiles) {
                section.classList.remove('hidden');
            } else {
                section.classList.add('hidden');
            }
        }
    }
    
    function updateProduct2Warning() {
        const warning = document.getElementById('product2-warning');
        if (currentConfig.includeProduct2) {
            warning.classList.add('hidden');
        } else {
            warning.classList.remove('hidden');
        }
    }
    
    function updateOrgConfig() {
        ['source', 'target'].forEach(type => {
            currentConfig[`${type}Org`] = {
                username: document.getElementById(`${type}-org-username`).value,
                instanceUrl: document.getElementById(`${type}-org-instance-url`).value,
                accessToken: document.getElementById(`${type}-org-access-token`).value || undefined
            };
        });
    }
    
    function generateFiles() {
        updateOrgConfig();
        updateExcludedObjects(); // Update excluded objects from textarea
        
        // Validate
        if (!currentConfig.sourceOrg.username || !currentConfig.sourceOrg.instanceUrl) {
            vscode.postMessage({ command: 'showError', message: 'Error: Source org is required' });
            return;
        }
        
        if (!currentConfig.targetOrg.username || !currentConfig.targetOrg.instanceUrl) {
            vscode.postMessage({ command: 'showError', message: 'Error: Target org is required' });
            return;
        }
        
        if (currentConfig.selectedPhases.length === 0) {
            vscode.postMessage({ command: 'showError', message: 'Error: At least one phase must be selected' });
            return;
        }
        
        vscode.postMessage({
            command: 'generateFiles',
            config: currentConfig,
            runAfter: false,
            simulation: false
        });
    }
    
    function addCustomFilter() {
        const container = document.getElementById('custom-filters');
        const filterDiv = document.createElement('div');
        filterDiv.className = 'custom-filter-item';
        
        // Get all object names from phase definitions
        const allObjects = [];
        phaseDefinitions.forEach(phase => {
            phase.objects.forEach(obj => allObjects.push(obj));
        });
        
        const objectSelect = document.createElement('select');
        objectSelect.innerHTML = '<option value="">Select object...</option>' +
            allObjects.map(obj => `<option value="${obj}">${obj}</option>`).join('');
        
        const filterInput = document.createElement('input');
        filterInput.type = 'text';
        filterInput.placeholder = 'WHERE clause (e.g., LastModifiedBy.Name = \'John\')';
        filterInput.style.flex = '2';
        
        const removeBtn = document.createElement('button');
        removeBtn.textContent = 'Remove';
        removeBtn.className = 'btn-secondary';
        removeBtn.addEventListener('click', () => {
            filterDiv.remove();
            updateCustomFilters();
        });
        
        filterDiv.appendChild(objectSelect);
        filterDiv.appendChild(filterInput);
        filterDiv.appendChild(removeBtn);
        
        container.appendChild(filterDiv);
        
        // Update filters when changed
        objectSelect.addEventListener('change', updateCustomFilters);
        filterInput.addEventListener('input', updateCustomFilters);
    }
    
    function updateCustomFilters() {
        const filters = [];
        document.querySelectorAll('.custom-filter-item').forEach(item => {
            const objectSelect = item.querySelector('select');
            const filterInput = item.querySelector('input[type="text"]');
            if (objectSelect.value && filterInput.value) {
                filters.push({
                    objectName: objectSelect.value,
                    whereClause: filterInput.value
                });
            }
        });
        currentConfig.customFilters = filters;
    }
    
    function updateExcludedObjects() {
        const textarea = document.getElementById('excluded-objects');
        const text = textarea.value.trim();
        if (text) {
            // Split by newlines, filter out empty lines, and trim each line
            currentConfig.excludedObjects = text.split('\n')
                .map(line => line.trim())
                .filter(line => line.length > 0);
        } else {
            // If empty, use defaults
            currentConfig.excludedObjects = [...DEFAULT_EXCLUDED_OBJECTS];
        }
    }
    
    function renderExcludedObjects() {
        const textarea = document.getElementById('excluded-objects');
        if (currentConfig.excludedObjects && currentConfig.excludedObjects.length > 0) {
            textarea.value = currentConfig.excludedObjects.join('\n');
        } else {
            textarea.value = DEFAULT_EXCLUDED_OBJECTS.join('\n');
            currentConfig.excludedObjects = [...DEFAULT_EXCLUDED_OBJECTS];
        }
        // Ensure Product2 is handled correctly based on includeProduct2
        updateExcludedObjectsForProduct2();
    }
    
    function updateExcludedObjectsForProduct2() {
        // Update excluded objects array based on includeProduct2
        if (!currentConfig.excludedObjects) {
            currentConfig.excludedObjects = [...DEFAULT_EXCLUDED_OBJECTS];
        }
        
        if (currentConfig.includeProduct2) {
            // Remove Product2 from excluded objects if it's there
            const product2Index = currentConfig.excludedObjects.indexOf('Product2');
            if (product2Index > -1) {
                currentConfig.excludedObjects.splice(product2Index, 1);
            }
        } else {
            // Add Product2 to excluded objects if it's not there
            if (!currentConfig.excludedObjects.includes('Product2')) {
                currentConfig.excludedObjects.push('Product2');
            }
        }
        
        // Update the textarea to reflect the change
        const textarea = document.getElementById('excluded-objects');
        textarea.value = currentConfig.excludedObjects.join('\n');
    }
    
    function renderPhases() {
        const container = document.getElementById('phase-selection');
        container.innerHTML = '';
        
        phaseDefinitions.forEach(phase => {
            const isCompleted = (currentConfig.completedPhases || []).includes(phase.phaseNumber);
            
            const phaseDiv = document.createElement('div');
            phaseDiv.className = 'phase-item';
            if (isCompleted) {
                phaseDiv.classList.add('phase-completed');
            }
            
            const checkbox = document.createElement('input');
            checkbox.type = 'checkbox';
            checkbox.id = `phase-${phase.phaseNumber}`;
            checkbox.checked = currentConfig.selectedPhases.includes(phase.phaseNumber);
            checkbox.addEventListener('change', (e) => {
                if (e.target.checked) {
                    currentConfig.selectedPhases.push(phase.phaseNumber);
                } else {
                    currentConfig.selectedPhases = currentConfig.selectedPhases.filter(p => p !== phase.phaseNumber);
                }
                renderIndividualPhases();
            });
            
            const infoDiv = document.createElement('div');
            infoDiv.className = 'phase-info';
            
            const title = document.createElement('div');
            title.className = 'phase-title';
            title.textContent = phase.description;
            if (isCompleted) {
                title.classList.add('completed');
            }
            
            const objects = document.createElement('div');
            objects.className = 'phase-objects';
            let objectsText = `${phase.objects.length} objects: ${phase.objects.join(', ')}`;
            if (isCompleted) {
                objectsText += ' ✓ Complete';
            }
            objects.textContent = objectsText;
            
            infoDiv.appendChild(title);
            infoDiv.appendChild(objects);
            
            phaseDiv.appendChild(checkbox);
            phaseDiv.appendChild(infoDiv);
            
            container.appendChild(phaseDiv);
        });
        
        renderIndividualPhases();
    }
    
    function renderIndividualPhases() {
        const container = document.getElementById('individual-phases');
        container.innerHTML = '';
        
        if (currentConfig.selectedPhases.length === 0) {
            container.innerHTML = '<p class="info-text">No phases selected. Select phases above to run individually.</p>';
            return;
        }
        
        const selectedPhases = phaseDefinitions.filter(p => currentConfig.selectedPhases.includes(p.phaseNumber));
        
        selectedPhases.forEach(phase => {
            const isCompleted = (currentConfig.completedPhases || []).includes(phase.phaseNumber);
            
            const phaseDiv = document.createElement('div');
            phaseDiv.className = 'individual-phase-item';
            if (isCompleted) {
                phaseDiv.classList.add('phase-completed');
            }
            
            const phaseInfo = document.createElement('div');
            phaseInfo.className = 'individual-phase-info';
            
            const phaseTitle = document.createElement('div');
            phaseTitle.className = 'individual-phase-title';
            phaseTitle.textContent = `Phase ${phase.phaseNumber}: ${phase.description}`;
            if (isCompleted) {
                phaseTitle.classList.add('completed');
            }
            
            const phaseObjects = document.createElement('div');
            phaseObjects.className = 'individual-phase-objects';
            phaseObjects.textContent = `${phase.objects.length} objects`;
            
            phaseInfo.appendChild(phaseTitle);
            phaseInfo.appendChild(phaseObjects);
            
            const phaseActions = document.createElement('div');
            phaseActions.className = 'individual-phase-actions';
            
            // Complete checkbox
            const completeCheckbox = document.createElement('input');
            completeCheckbox.type = 'checkbox';
            completeCheckbox.id = `complete-${phase.phaseNumber}`;
            completeCheckbox.className = 'phase-complete-checkbox';
            completeCheckbox.checked = isCompleted;
            completeCheckbox.title = isCompleted ? 'Mark as incomplete' : 'Mark as complete';
            completeCheckbox.addEventListener('change', (e) => {
                togglePhaseComplete(phase.phaseNumber, e.target.checked);
            });
            
            const completeLabel = document.createElement('label');
            completeLabel.htmlFor = `complete-${phase.phaseNumber}`;
            completeLabel.className = 'phase-complete-label';
            completeLabel.textContent = isCompleted ? '✓ Complete' : 'Mark Complete';
            completeLabel.title = isCompleted ? 'Mark as incomplete' : 'Mark as complete';
            
            const simButton = document.createElement('button');
            simButton.className = 'btn-secondary btn-small';
            simButton.textContent = 'Run Simulation';
            simButton.id = `sim-button-${phase.phaseNumber}`;
            simButton.disabled = isCompleted;
            if (!isCompleted) {
                simButton.addEventListener('click', () => {
                    showConfirmModal(phase.phaseNumber, true);
                });
            }
            
            const runButton = document.createElement('button');
            runButton.className = 'btn-primary btn-small';
            runButton.textContent = 'Run';
            runButton.id = `run-button-${phase.phaseNumber}`;
            runButton.disabled = isCompleted;
            if (!isCompleted) {
                runButton.addEventListener('click', () => {
                    showConfirmModal(phase.phaseNumber, false);
                });
            }
            
            phaseActions.appendChild(completeCheckbox);
            phaseActions.appendChild(completeLabel);
            phaseActions.appendChild(simButton);
            phaseActions.appendChild(runButton);
            
            phaseDiv.appendChild(phaseInfo);
            phaseDiv.appendChild(phaseActions);
            
            container.appendChild(phaseDiv);
        });
    }
    
    function showConfirmModal(phaseNumber, simulation) {
        const phase = phaseDefinitions.find(p => p.phaseNumber === phaseNumber);
        const phaseName = phase ? `Phase ${phaseNumber}: ${phase.description}` : `Phase ${phaseNumber}`;
        
        const modal = document.getElementById('confirm-modal');
        const modalTitle = document.getElementById('modal-title');
        const modalMessage = document.getElementById('modal-message');
        
        if (simulation) {
            modalTitle.textContent = 'Confirm Simulation Run';
            modalMessage.textContent = `Are you sure you want to run a simulation for ${phaseName}? This will test the migration without making any changes to the target org.`;
        } else {
            modalTitle.textContent = 'Confirm Migration Run';
            modalMessage.textContent = `Are you sure you want to run ${phaseName}? This will execute the migration and make changes to the target org.`;
        }
        
        // Store the pending action
        pendingPhaseAction = { phaseNumber, simulation };
        
        // Show modal
        modal.classList.add('show');
        
        // Focus the confirm button
        setTimeout(() => {
            document.getElementById('modal-confirm').focus();
        }, 100);
    }
    
    function hideConfirmModal() {
        const modal = document.getElementById('confirm-modal');
        modal.classList.remove('show');
        pendingPhaseAction = null;
    }
    
    function togglePhaseComplete(phaseNumber, isComplete) {
        if (!currentConfig.completedPhases) {
            currentConfig.completedPhases = [];
        }
        
        if (isComplete) {
            if (!currentConfig.completedPhases.includes(phaseNumber)) {
                currentConfig.completedPhases.push(phaseNumber);
            }
        } else {
            currentConfig.completedPhases = currentConfig.completedPhases.filter(p => p !== phaseNumber);
        }
        
        // Re-render to update UI
        renderIndividualPhases();
        
        // Auto-save if config name exists
        const configName = document.getElementById('config-name').value.trim() || currentConfig.configName;
        if (configName) {
            currentConfig.configName = configName;
            // Update the name field if it was empty but we had a configName
            if (!document.getElementById('config-name').value.trim() && currentConfig.configName) {
                document.getElementById('config-name').value = currentConfig.configName;
            }
            vscode.postMessage({ command: 'saveConfig', config: currentConfig });
        }
    }
    
    function runIndividualPhase(phaseNumber, simulation) {
        updateOrgConfig();
        
        // Validate
        if (!currentConfig.sourceOrg.username || !currentConfig.sourceOrg.instanceUrl) {
            vscode.postMessage({ command: 'showError', message: 'Error: Source org is required' });
            return;
        }
        
        if (!currentConfig.targetOrg.username || !currentConfig.targetOrg.instanceUrl) {
            vscode.postMessage({ command: 'showError', message: 'Error: Target org is required' });
            return;
        }
        
        // Hide modal before running
        hideConfirmModal();
        
        vscode.postMessage({
            command: 'runIndividualPhase',
            config: currentConfig,
            phaseNumber: phaseNumber,
            simulation: simulation
        });
    }
    
    function renderOrgList() {
        const sourceSelect = document.getElementById('source-org-select');
        const targetSelect = document.getElementById('target-org-select');
        
        const updateSelect = (select) => {
            const currentValue = select.value;
            select.innerHTML = '<option value="">Select org...</option>' +
                orgList.map(org => 
                    `<option value="${org.alias}" ${org.alias === currentValue ? 'selected' : ''}>${org.alias || org.username}</option>`
                ).join('');
        };
        
        updateSelect(sourceSelect);
        updateSelect(targetSelect);
    }
    
    
    function loadConfig(config) {
        currentConfig = config;
        
        // Initialize completedPhases if not present
        if (!currentConfig.completedPhases) {
            currentConfig.completedPhases = [];
        }
        
        // Initialize excludedObjects if not present (for old configs)
        if (!currentConfig.excludedObjects || currentConfig.excludedObjects.length === 0) {
            currentConfig.excludedObjects = [...DEFAULT_EXCLUDED_OBJECTS];
        }
        
        // Ensure selectedPhases includes all available phases if it's missing some
        // This handles cases where old configs only had 10 phases
        if (phaseDefinitions.length > 0) {
            const allPhaseNumbers = phaseDefinitions.map(p => p.phaseNumber);
            const missingPhases = allPhaseNumbers.filter(p => !currentConfig.selectedPhases.includes(p));
            if (missingPhases.length > 0) {
                // Add missing phases (like phase 11) to the config
                currentConfig.selectedPhases = [...currentConfig.selectedPhases, ...missingPhases].sort((a, b) => a - b);
            }
        }
        
        // Update UI - populate config name field
        document.getElementById('config-name').value = config.configName || '';
        
        // Update UI
        document.getElementById('include-product2').checked = config.includeProduct2 || false;
        document.getElementById('dml-operation').value = config.operation || 'Upsert';
        document.getElementById('modified-since').value = config.modifiedSince || '';
        document.getElementById('output-dir').value = config.outputDir || 'cpq-config-only-migration';
        
        // Update excluded objects UI
        renderExcludedObjects();
        
        // Update org fields
        if (config.sourceOrg) {
            document.getElementById('source-org-username').value = config.sourceOrg.username || '';
            document.getElementById('source-org-instance-url').value = config.sourceOrg.instanceUrl || '';
            document.getElementById('source-org-access-token').value = config.sourceOrg.accessToken || '';
        }
        
        if (config.targetOrg) {
            document.getElementById('target-org-username').value = config.targetOrg.username || '';
            document.getElementById('target-org-instance-url').value = config.targetOrg.instanceUrl || '';
            document.getElementById('target-org-access-token').value = config.targetOrg.accessToken || '';
        }
        
        updateProduct2Warning();
        // Re-render phases to reflect updated selectedPhases
        if (phaseDefinitions.length > 0) {
            renderPhases();
            renderIndividualPhases();
        }
        requestPhaseDefinitions();
        // Check for existing phase files
        checkPhaseFiles();
    }
    
    // Handle messages from extension
    window.addEventListener('message', event => {
        const message = event.data;
        
        switch (message.command) {
            case 'phaseDefinitions':
                phaseDefinitions = message.phases;
                // Ensure selectedPhases includes all available phases
                // This handles cases where old configs only had 10 phases
                const allPhaseNumbers = phaseDefinitions.map(p => p.phaseNumber);
                const missingPhases = allPhaseNumbers.filter(p => !currentConfig.selectedPhases.includes(p));
                if (missingPhases.length > 0) {
                    // Add missing phases (like phase 11) to the config
                    currentConfig.selectedPhases = [...currentConfig.selectedPhases, ...missingPhases].sort((a, b) => a - b);
                }
                // Ensure completedPhases is initialized
                if (!currentConfig.completedPhases) {
                    currentConfig.completedPhases = [];
                }
                renderPhases();
                renderIndividualPhases();
                break;
                
            case 'orgList':
                orgList = message.orgs || [];
                if (message.error) {
                    vscode.postMessage({ command: 'showError', message: message.error });
                }
                renderOrgList();
                if (orgList.length === 0 && !message.error) {
                    vscode.postMessage({ command: 'showInfo', message: 'No orgs found. Make sure you have authorized orgs with "sf org login" or "sf auth login"' });
                }
                break;
                
            case 'orgDetails':
                if (message.type === 'source') {
                    document.getElementById('source-org-username').value = message.org.username;
                    document.getElementById('source-org-instance-url').value = message.org.instanceUrl;
                    if (message.org.accessToken) {
                        document.getElementById('source-org-access-token').value = message.org.accessToken;
                    }
                    updateOrgConfig();
                } else {
                    document.getElementById('target-org-username').value = message.org.username;
                    document.getElementById('target-org-instance-url').value = message.org.instanceUrl;
                    if (message.org.accessToken) {
                        document.getElementById('target-org-access-token').value = message.org.accessToken;
                    }
                    updateOrgConfig();
                }
                break;
                
            case 'configList':
                const loadSelect = document.getElementById('load-config');
                loadSelect.innerHTML = '<option value="">Load configuration...</option>' +
                    message.configs.map(name => `<option value="${name}">${name}</option>`).join('');
                break;
                
            case 'configLoaded':
                loadConfig(message.config);
                // Configuration loaded - notification handled by backend
                break;
                
            case 'configSaved':
                // Configuration saved - notification handled by backend
                // Update the load dropdown to reflect the saved config
                requestSavedConfigs();
                // Keep the config name in the input field
                // (it's already there, but ensure it's set)
                if (currentConfig.configName) {
                    document.getElementById('config-name').value = currentConfig.configName;
                }
                break;
                
            case 'configDeleted':
                // Configuration deleted - notification handled by backend
                requestSavedConfigs();
                break;
                
            case 'configExported':
                const json = JSON.stringify(message.config, null, 2);
                navigator.clipboard.writeText(json).then(() => {
                    // Configuration exported - notification handled by backend
                });
                break;
                
            case 'configImported':
                loadConfig(message.config);
                // Configuration imported - notification handled by backend
                break;
                
            case 'phaseFilesStatus':
                updateGenerateButtonText(message.hasFiles);
                toggleRunPhasesSection(message.hasFiles);
                break;
        }
    });
})();

