/**
 * DATTEBAYO! - Ultimate Naruto Shinobi Portal
 * Main Javascript Core Engine
 */

const BASE_URL = 'https://dattebayo-api.onrender.com';

// --- APPLICATION STATE ---
const state = {
    currentView: 'home',
    currentPage: 1,
    totalPages: 1,
    pageSize: 20,
    searchQuery: '',
    
    // Filters
    selectedClan: '',
    selectedVillage: '',
    
    // Directories toggles
    selectedOrg: 'akatsuki',
    selectedDir: 'clans',
    
    // Global data cache
    clansList: [],
    villagesList: [],
    characterCache: {}, // Maps ID -> character details object
    
    // Filter Index maps (Name -> Array of character numeric IDs)
    clanIdMap: {},
    villageIdMap: {}
};

// --- INITIALIZATION ---
document.addEventListener('DOMContentLoaded', () => {
    initThemes();
    initNavigation();
    initEventListeners();
    loadDashboardData();
    preloadGlobalFilters();
});

// --- THEME SYSTEM ---
function initThemes() {
    const savedTheme = localStorage.getItem('naruto-portal-theme') || 'default';
    setTheme(savedTheme);
    
    document.querySelectorAll('.theme-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const theme = btn.getAttribute('data-theme');
            setTheme(theme);
        });
    });
}

function setTheme(theme) {
    document.querySelectorAll('.theme-btn').forEach(b => b.classList.remove('active'));
    
    const body = document.body;
    if (theme === 'default') {
        body.removeAttribute('data-theme');
        document.querySelector('.theme-btn[data-theme="default"]').classList.add('active');
    } else {
        body.setAttribute('data-theme', theme);
        document.querySelector(`.theme-btn[data-theme="${theme}"]`).classList.add('active');
    }
    
    localStorage.setItem('naruto-portal-theme', theme);
}

// --- ROUTING & NAVIGATION ---
function initNavigation() {
    const navLinks = document.querySelectorAll('.nav-links li');
    const mobileToggle = document.getElementById('mobile-nav-toggle');
    const navbarLinks = document.getElementById('navbar-links');
    
    navLinks.forEach(link => {
        link.addEventListener('click', (e) => {
            e.preventDefault();
            const view = link.getAttribute('data-view');
            
            navLinks.forEach(l => l.classList.remove('active'));
            link.classList.add('active');
            
            navbarLinks.classList.remove('active'); // Close mobile menu drawer
            
            switchView(view);
        });
    });
    
    // Mobile Nav Toggle Drawer
    mobileToggle.addEventListener('click', () => {
        navbarLinks.classList.toggle('active');
    });
    
    // Listen for hash changes for back/forward navigation support
    window.addEventListener('hashchange', () => {
        const hash = window.location.hash.replace('#', '');
        if (hash) {
            const matchingLink = document.querySelector(`.nav-links li[data-view="${hash}"]`);
            if (matchingLink) {
                navLinks.forEach(l => l.classList.remove('active'));
                matchingLink.classList.add('active');
                switchView(hash);
            }
        }
    });
    
    // Quick Nav buttons on Dashboard
    document.querySelectorAll('.quick-nav-card').forEach(card => {
        card.addEventListener('click', () => {
            const targetView = card.getAttribute('data-target');
            navigateToView(targetView);
        });
    });
}

function navigateToView(viewName) {
    const navItem = document.querySelector(`.nav-links li[data-view="${viewName}"]`);
    if (navItem) {
        navItem.click();
    } else {
        switchView(viewName);
    }
}

function switchView(viewName) {
    state.currentView = viewName;
    window.location.hash = viewName;
    
    // Close detail modal if open
    closeModal();
    
    // Handle view switches
    document.querySelectorAll('.view-section').forEach(section => {
        section.classList.remove('active');
    });
    
    const activeSection = document.getElementById(`view-${viewName}`);
    if (activeSection) {
        activeSection.classList.add('active');
    }
    
    // Scroll below hero banner smoothly
    const heroHeight = document.getElementById('hero-banner').offsetHeight;
    window.scrollTo({
        top: heroHeight - 80,
        behavior: 'smooth'
    });
    
    // Trigger view-specific loaders
    if (viewName === 'characters') {
        loadCharacters();
    } else if (viewName === 'organizations') {
        loadOrganizationView();
    } else if (viewName === 'clans-villages') {
        loadClansVillagesView();
    } else if (viewName === 'tailed-beasts') {
        loadTailedBeastsView();
    }
}

// --- EVENT LISTENERS (SEARCH & FILTERS) ---
function initEventListeners() {
    // Debounce search input
    let searchDebounce;
    const searchInput = document.getElementById('character-search-input');
    searchInput.addEventListener('input', (e) => {
        clearTimeout(searchDebounce);
        searchDebounce = setTimeout(() => {
            state.searchQuery = e.target.value.trim();
            state.currentPage = 1;
            loadCharacters();
        }, 400);
    });
    
    // Dropdown filters
    const clanSelect = document.getElementById('clan-filter-select');
    clanSelect.addEventListener('change', (e) => {
        state.selectedClan = e.target.value;
        state.currentPage = 1;
        loadCharacters();
    });
    
    const villageSelect = document.getElementById('village-filter-select');
    villageSelect.addEventListener('change', (e) => {
        state.selectedVillage = e.target.value;
        state.currentPage = 1;
        loadCharacters();
    });
    
    // Pagination buttons
    document.getElementById('prev-page-btn').addEventListener('click', () => {
        if (state.currentPage > 1) {
            state.currentPage--;
            loadCharacters();
        }
    });
    
    document.getElementById('next-page-btn').addEventListener('click', () => {
        if (state.currentPage < state.totalPages) {
            state.currentPage++;
            loadCharacters();
        }
    });
    
    // Directory tabs (Clans vs Villages)
    document.getElementById('dir-tab-clans').addEventListener('click', () => {
        toggleDirectoryTab('clans');
    });
    document.getElementById('dir-tab-villages').addEventListener('click', () => {
        toggleDirectoryTab('villages');
    });
    
    // Organization tabs (Akatsuki vs Kara)
    document.getElementById('org-tab-akatsuki').addEventListener('click', () => {
        toggleOrgTab('akatsuki');
    });
    document.getElementById('org-tab-kara').addEventListener('click', () => {
        toggleOrgTab('kara');
    });
    
    // Sidebar view Akatsuki button
    document.getElementById('go-to-akatsuki-btn').addEventListener('click', () => {
        toggleOrgTab('akatsuki');
        navigateToView('organizations');
    });
    
    // Close modal listener
    document.getElementById('modal-close-btn').addEventListener('click', closeModal);
    document.getElementById('detail-modal').addEventListener('click', (e) => {
        if (e.target.id === 'detail-modal') closeModal();
    });
    
    // Detail Modal Tabs switching
    document.querySelectorAll('.modal-tab-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('.modal-tab-btn').forEach(b => b.classList.remove('active'));
            document.querySelectorAll('.modal-tab-pane').forEach(p => p.classList.remove('active'));
            
            btn.classList.add('active');
            const targetPane = btn.getAttribute('data-pane');
            document.getElementById(targetPane).classList.add('active');
        });
    });
}

// --- DYNAMIC DATA LOADERS ---

// Hero stats & home previews
async function loadDashboardData() {
    try {
        // Fetch total character stats
        fetch(`${BASE_URL}/characters?limit=1`)
            .then(res => res.json())
            .then(data => {
                if (data.total) document.getElementById('stat-shinobi').textContent = data.total.toLocaleString();
            }).catch(err => console.error("Stats error: ", err));

        // Fetch clans stats count
        fetch(`${BASE_URL}/clans?limit=1`)
            .then(res => res.json())
            .then(data => {
                if (data.total) document.getElementById('stat-clans').textContent = data.total;
            }).catch(err => console.error("Stats error: ", err));

        // Fetch villages stats count
        fetch(`${BASE_URL}/villages?limit=1`)
            .then(res => res.json())
            .then(data => {
                if (data.total) document.getElementById('stat-villages').textContent = data.total;
            }).catch(err => console.error("Stats error: ", err));
            
        // Load Daily Featured Shinobi (e.g. Sasuke Uchiha (1307) or Naruto Uzumaki (1344))
        const featuredId = Math.random() > 0.5 ? 1344 : 1307; // Toggle between Naruto and Sasuke
        fetchCharacterDetails(featuredId).then(ninja => {
            renderFeaturedNinja(ninja);
        });
        
        // Load sidebar preview rosters (Akatsuki & Kara)
        loadOrganizationPreviews();

    } catch (error) {
        console.error('Error loading dashboard data:', error);
    }
}

// Preload clans & villages lists for drop-downs
async function preloadGlobalFilters() {
    try {
        const [clansRes, villagesRes] = await Promise.all([
            fetch(`${BASE_URL}/clans?limit=100`),
            fetch(`${BASE_URL}/villages?limit=100`)
        ]);
        
        const clansData = await clansRes.json();
        const villagesData = await villagesRes.json();
        
        state.clansList = clansData.clans || [];
        state.villagesList = villagesData.villages || [];
        
        // Populate dropdown selectors
        const clanSelect = document.getElementById('clan-filter-select');
        state.clansList.sort((a,b) => a.name.localeCompare(b.name)).forEach(clan => {
            state.clanIdMap[clan.name] = clan.characters;
            const opt = document.createElement('option');
            opt.value = clan.name;
            opt.textContent = clan.name;
            clanSelect.appendChild(opt);
        });
        
        const villageSelect = document.getElementById('village-filter-select');
        state.villagesList.sort((a,b) => a.name.localeCompare(b.name)).forEach(village => {
            state.villageIdMap[village.name] = village.characters;
            const opt = document.createElement('option');
            opt.value = village.name;
            opt.textContent = village.name;
            villageSelect.appendChild(opt);
        });

    } catch (error) {
        console.error('Error preloading filters:', error);
    }
}

// Sidebars preview listings
async function loadOrganizationPreviews() {
    try {
        // Load Akatsuki
        const akatsukiRes = await fetch(`${BASE_URL}/akatsuki?limit=4`);
        const akatsukiData = await akatsukiRes.json();
        renderMiniList('akatsuki-preview-list', akatsukiData.akatsuki);
        
        // Load Kara
        const karaRes = await fetch(`${BASE_URL}/kara?limit=4`);
        const karaData = await karaRes.json();
        renderMiniList('kara-preview-list', karaData.kara);
    } catch (error) {
        console.error('Error loading organization previews:', error);
    }
}

// --- SHINOBI DATABASE LISTING ENGINE ---
async function loadCharacters() {
    const grid = document.getElementById('characters-grid');
    grid.innerHTML = '<div class="grid-loading-state"><div class="shuriken-spinner"></div><p class="loading-text">Summoning Shinobi...</p></div>';
    
    // Check if dynamic client-side filtering is required
    const isClanFiltered = !!state.selectedClan;
    const isVillageFiltered = !!state.selectedVillage;
    
    try {
        if (isClanFiltered || isVillageFiltered) {
            // Client-side intersection based on cached IDs
            let filteredIds = [];
            
            if (isClanFiltered && isVillageFiltered) {
                const clanIds = state.clanIdMap[state.selectedClan] || [];
                const villageIds = state.villageIdMap[state.selectedVillage] || [];
                // Intersection of arrays
                filteredIds = clanIds.filter(id => villageIds.includes(id));
            } else if (isClanFiltered) {
                filteredIds = state.clanIdMap[state.selectedClan] || [];
            } else {
                filteredIds = state.villageIdMap[state.selectedVillage] || [];
            }
            
            // Client-side text search filter if anything entered in search bar
            if (state.searchQuery) {
                // To filter IDs by text search, we need to inspect names in character cache OR fetch search first.
                // For simplicity, we search the search query from API and intersect IDs
                const searchRes = await fetch(`${BASE_URL}/characters?name=${encodeURIComponent(state.searchQuery)}&limit=100`);
                const searchData = await searchRes.json();
                const searchedIds = (searchData.characters || []).map(ninja => ninja.id);
                filteredIds = filteredIds.filter(id => searchedIds.includes(id));
            }
            
            // Calculate pagination
            state.totalPages = Math.ceil(filteredIds.length / state.pageSize);
            updatePaginationControls();
            
            if (filteredIds.length === 0) {
                renderEmptyState(grid, "No Shinobi Match Filter Criteria", "Try adjusting your search query, clan, or village filters to find characters.");
                return;
            }
            
            // Slice IDs for current page
            const startIndex = (state.currentPage - 1) * state.pageSize;
            const endIndex = startIndex + state.pageSize;
            const pageIds = filteredIds.slice(startIndex, endIndex);
            
            // Fetch character details for the visible 20 items in parallel
            const characters = await Promise.all(
                pageIds.map(id => fetchCharacterDetails(id))
            );
            
            // Render grid
            renderNinjaGrid(grid, characters.filter(c => c !== null));
            
        } else {
            // Standard API pagination with optional global search
            let queryUrl = `${BASE_URL}/characters?page=${state.currentPage}&limit=${state.pageSize}`;
            if (state.searchQuery) {
                queryUrl = `${BASE_URL}/characters?name=${encodeURIComponent(state.searchQuery)}&page=${state.currentPage}&limit=${state.pageSize}`;
            }
            
            const res = await fetch(queryUrl);
            const data = await res.json();
            
            state.totalPages = Math.ceil((data.total || 0) / state.pageSize) || 1;
            updatePaginationControls();
            
            const list = data.characters || [];
            if (list.length === 0) {
                renderEmptyState(grid, "No Shinobi Found", `We couldn't find any characters named "${state.searchQuery}". Double-check the spelling and try again.`);
                return;
            }
            
            // Cache these loaded characters
            list.forEach(ninja => {
                state.characterCache[ninja.id] = ninja;
            });
            
            renderNinjaGrid(grid, list);
        }
    } catch (error) {
        console.error('Error loading characters:', error);
        renderEmptyState(grid, "Summoning Failed", "There was an issue connecting to the Shinobi API. Please check your internet connection and try again.");
    }
}

// Parallel helper that uses cache
async function fetchCharacterDetails(id) {
    if (state.characterCache[id]) {
        return state.characterCache[id];
    }
    try {
        const res = await fetch(`${BASE_URL}/characters/${id}`);
        const data = await res.json();
        state.characterCache[id] = data;
        return data;
    } catch (error) {
        console.error(`Error fetching character ${id}:`, error);
        return null;
    }
}

function updatePaginationControls() {
    const prevBtn = document.getElementById('prev-page-btn');
    const nextBtn = document.getElementById('next-page-btn');
    const indicator = document.getElementById('page-num-display');
    
    prevBtn.disabled = state.currentPage === 1;
    nextBtn.disabled = state.currentPage >= state.totalPages;
    
    indicator.innerHTML = `Page <span>${state.currentPage}</span> of <span>${state.totalPages || 1}</span>`;
}

// --- ORGANIZATIONS ARCHIVE VIEW ---
async function loadOrganizationView() {
    const grid = document.getElementById('orgs-grid');
    grid.innerHTML = '<div class="grid-loading-state"><div class="shuriken-spinner"></div><p class="loading-text">Infiltrating Organisation...</p></div>';
    
    try {
        const res = await fetch(`${BASE_URL}/${state.selectedOrg}?limit=60`);
        const data = await res.json();
        
        const list = data[state.selectedOrg] || [];
        
        if (list.length === 0) {
            renderEmptyState(grid, "Roster Empty", "No operatives could be loaded at this time.");
            return;
        }
        
        // Render operatives
        grid.innerHTML = '';
        list.forEach(operative => {
            // Operatives might have different structures, but standard rendering works!
            state.characterCache[operative.id] = operative;
            
            const card = createNinjaCard(operative);
            // Dynamic thematic overlay
            card.classList.add(state.selectedOrg === 'akatsuki' ? 'akatsuki-border' : 'kara-border');
            grid.appendChild(card);
        });
        
    } catch (error) {
        console.error('Error loading organizations:', error);
        renderEmptyState(grid, "Failed to Load Roster", "Could not connect to the organization headquarters database.");
    }
}

function toggleOrgTab(orgName) {
    state.selectedOrg = orgName;
    
    document.getElementById('org-tab-akatsuki').classList.remove('active');
    document.getElementById('org-tab-kara').classList.remove('active');
    
    if (orgName === 'akatsuki') {
        document.getElementById('org-tab-akatsuki').classList.add('active');
    } else {
        document.getElementById('org-tab-kara').classList.add('active');
    }
    
    if (state.currentView === 'organizations') {
        loadOrganizationView();
    }
}

// --- CLANS & VILLAGES VIEW ---
async function loadClansVillagesView() {
    const grid = document.getElementById('clans-villages-grid');
    grid.innerHTML = '<div class="grid-loading-state"><div class="shuriken-spinner"></div><p class="loading-text">Mapping Territory...</p></div>';
    
    try {
        if (state.selectedDir === 'clans') {
            if (state.clansList.length === 0) {
                await preloadGlobalFilters();
            }
            renderClansGrid(grid, state.clansList);
        } else {
            if (state.villagesList.length === 0) {
                await preloadGlobalFilters();
            }
            renderVillagesGrid(grid, state.villagesList);
        }
    } catch (error) {
        console.error('Error loading directories:', error);
        renderEmptyState(grid, "Failed to map territory", "Territory data could not be parsed.");
    }
}

function toggleDirectoryTab(dirName) {
    state.selectedDir = dirName;
    
    document.getElementById('dir-tab-clans').classList.remove('active');
    document.getElementById('dir-tab-villages').classList.remove('active');
    
    if (dirName === 'clans') {
        document.getElementById('dir-tab-clans').classList.add('active');
    } else {
        document.getElementById('dir-tab-villages').classList.add('active');
    }
    
    if (state.currentView === 'clans-villages') {
        loadClansVillagesView();
    }
}

// --- TAILED BEASTS VIEW ---
async function loadTailedBeastsView() {
    const container = document.getElementById('beasts-list-container');
    container.innerHTML = '<div class="grid-loading-state"><div class="shuriken-spinner"></div><p class="loading-text">Releasing Tailed Beasts...</p></div>';
    
    try {
        const res = await fetch(`${BASE_URL}/tailed-beasts?limit=20`);
        const data = await res.json();
        
        const beasts = data['tailed-beasts'] || [];
        
        container.innerHTML = '';
        
        // Sort beasts logically by number of tails: Shukaku(One-Tail=id:154 or 1. Chomei=7, Matatabi=2, Gyuki=8, Kurama=9, Isobu=3, Son Goku=4, Kokuo=5, Saiken=6, Ten-Tails=1)
        // Let's sort them manually by ID or by tail counts if names match.
        // We'll just display them beautifully as returned or sort them nicely
        beasts.sort((a,b) => {
            const getTails = (name) => {
                if (name.includes('One')) return 1;
                if (name.includes('Two')) return 2;
                if (name.includes('Three')) return 3;
                if (name.includes('Four')) return 4;
                if (name.includes('Five')) return 5;
                if (name.includes('Six')) return 6;
                if (name.includes('Seven')) return 7;
                if (name.includes('Eight')) return 8;
                if (name.includes('Nine') || name.includes('Kurama')) return 9;
                if (name.includes('Ten')) return 10;
                return 100; // Unknown
            };
            return getTails(a.name) - getTails(b.name);
        });

        beasts.forEach(beast => {
            state.characterCache[beast.id] = beast;
            
            const row = document.createElement('div');
            row.className = 'beast-row';
            
            const imageSrc = (beast.images && beast.images.length > 0) ? beast.images[0] : '';
            const classification = beast.personal && beast.personal.classification ? beast.personal.classification : 'Tailed Beast';
            const species = beast.personal && beast.personal.species ? beast.personal.species : 'Chakra Titan';
            const status = beast.personal && beast.personal.status ? beast.personal.status : 'Active';
            const jinchurikis = beast.personal && beast.personal.jinchuriki ? beast.personal.jinchuriki.join(', ') : 'None';
            const affinity = beast.natureType ? beast.natureType.slice(0, 3).join(', ') : 'Pure Chakra';
            
            const jutsus = beast.jutsu ? beast.jutsu.slice(0, 4) : [];
            const badgesHTML = jutsus.map(j => `<span class="beast-badge"><i class="fa-solid fa-fire-flame-curved"></i> ${j}</span>`).join('');
            
            row.innerHTML = `
                <div class="beast-visual-side">
                    ${imageSrc ? 
                        `<img src="${imageSrc}" alt="${beast.name}" onerror="this.onerror=null; this.parentNode.innerHTML=getFallbackImageHTML('${beast.name}');">` : 
                        getFallbackImageHTML(beast.name)
                    }
                </div>
                <div class="beast-info-side">
                    <h3 class="beast-name-title">${beast.name}</h3>
                    <div class="beast-species"><i class="fa-solid fa-dna"></i> ${species} | ${classification}</div>
                    
                    <div class="beast-props-grid">
                        <div class="beast-prop">
                            <div class="beast-prop-label">Chakra Affinity</div>
                            <div class="beast-prop-val">${affinity}</div>
                        </div>
                        <div class="beast-prop">
                            <div class="beast-prop-label">Status</div>
                            <div class="beast-prop-val" style="color: ${status === 'Deceased' ? '#ef4444' : 'var(--accent)'};">${status}</div>
                        </div>
                        <div class="beast-prop" style="grid-column: span 2;">
                            <div class="beast-prop-label">Jinchuriki Hosts</div>
                            <div class="beast-prop-val">${jinchurikis}</div>
                        </div>
                    </div>
                    
                    <h4 style="font-size: 0.8rem; text-transform: uppercase; color: var(--text-muted); letter-spacing: 1px; margin-bottom: 0.5rem;">Signature Abilities</h4>
                    <div class="beast-badges">
                        ${badgesHTML || '<span class="beast-badge">Tailed Beast Chakra Ball</span>'}
                    </div>
                </div>
            `;
            
            container.appendChild(row);
        });

    } catch (error) {
        console.error('Error loading tailed beasts:', error);
        container.innerHTML = '<div style="text-align: center; padding: 4rem 0;"><i class="fa-solid fa-warning" style="font-size: 3rem; color: #ef4444; margin-bottom: 1.5rem;"></i><p>Could not unleash the Tailed Beasts.</p></div>';
    }
}

// --- RENDERING DOM HELPER FUNCTIONS ---

// Character main grid renderer
function renderNinjaGrid(container, characters) {
    container.innerHTML = '';
    characters.forEach(ninja => {
        const card = createNinjaCard(ninja);
        container.appendChild(card);
    });
}

function createNinjaCard(ninja) {
    const card = document.createElement('div');
    card.className = 'ninja-card';
    card.setAttribute('data-id', ninja.id);
    
    const imageSrc = (ninja.images && ninja.images.length > 0) ? ninja.images[0] : '';
    const name = ninja.name;
    const clan = ninja.personal && ninja.personal.clan ? `${ninja.personal.clan} Clan` : 'Shinobi';
    
    // Ranks tags
    let rank = 'Genin';
    if (ninja.rank && ninja.rank.ninjaRank) {
        rank = Object.values(ninja.rank.ninjaRank)[0] || 'Genin';
    } else if (ninja.personal && ninja.personal.classification) {
        rank = Array.isArray(ninja.personal.classification) ? ninja.personal.classification[0] : ninja.personal.classification;
    }
    
    // Affiliation tag
    const affiliation = ninja.personal && ninja.personal.affiliation ? 
        (Array.isArray(ninja.personal.affiliation) ? ninja.personal.affiliation[0] : ninja.personal.affiliation) : 
        'Unknown Village';
        
    card.innerHTML = `
        <div class="ninja-card-header">
            ${imageSrc ? 
                `<img src="${imageSrc}" class="ninja-card-image" alt="${name}" onerror="this.onerror=null; this.replaceWith(createFallbackImageNode('${name}'));">` : 
                getFallbackImageHTML(name)
            }
            <div class="ninja-image-overlay"></div>
            <span class="ninja-card-badge">${rank}</span>
        </div>
        <div class="ninja-card-body">
            <h4 class="ninja-card-title">${name}</h4>
            <div class="ninja-card-meta">
                <span class="meta-tag special">${clan}</span>
                <span class="meta-tag">${affiliation}</span>
            </div>
            <div class="ninja-card-footer">
                <div class="ninja-card-footer-item">
                    <i class="fa-solid fa-scroll"></i> <span>${ninja.jutsu ? ninja.jutsu.length : 0} Jutsu</span>
                </div>
                <div class="ninja-card-footer-item">
                    <i class="fa-solid fa-bolt"></i> <span>${ninja.natureType ? ninja.natureType.length : 0} Elements</span>
                </div>
            </div>
        </div>
    `;
    
    // Clicking card opens popup detail modal
    card.addEventListener('click', () => {
        openDetailModal(ninja.id);
    });
    
    return card;
}

// Sidebars renderers
function renderMiniList(containerId, list) {
    const container = document.getElementById(containerId);
    container.innerHTML = '';
    
    if (!list || list.length === 0) {
        container.innerHTML = '<p style="color: var(--text-muted); font-size: 0.85rem; padding: 1rem 0;">No information available</p>';
        return;
    }
    
    list.forEach(ninja => {
        const item = document.createElement('div');
        item.className = 'mini-item';
        
        const imageSrc = (ninja.images && ninja.images.length > 0) ? ninja.images[0] : '';
        const clan = ninja.personal && ninja.personal.clan ? `${ninja.personal.clan} Clan` : 'Shinobi';
        
        item.innerHTML = `
            ${imageSrc ? 
                `<img class="mini-img" src="${imageSrc}" alt="${ninja.name}" onerror="this.onerror=null; this.replaceWith(createFallbackMiniNode('${ninja.name}'));">` : 
                `<div class="mini-img" style="background: var(--accent); display:flex; align-items:center; justify-content:center; color: var(--bg-primary); font-weight:800; font-size:0.9rem;">${getInitials(ninja.name)}</div>`
            }
            <div class="mini-info">
                <div class="mini-name">${ninja.name}</div>
                <div class="mini-meta">${clan}</div>
            </div>
            <i class="fa-solid fa-chevron-right mini-arrow"></i>
        `;
        
        item.addEventListener('click', () => {
            state.characterCache[ninja.id] = ninja;
            openDetailModal(ninja.id);
        });
        
        container.appendChild(item);
    });
}

function renderFeaturedNinja(ninja) {
    const container = document.getElementById('featured-ninja-container');
    if (!ninja) {
        container.innerHTML = '<p>Could not summon featured ninja.</p>';
        return;
    }
    
    const imageSrc = (ninja.images && ninja.images.length > 0) ? ninja.images[0] : '';
    const clan = ninja.personal && ninja.personal.clan ? `${ninja.personal.clan} Clan` : 'Legendary Shinobi';
    const affiliation = ninja.personal && ninja.personal.affiliation ? 
        (Array.isArray(ninja.personal.affiliation) ? ninja.personal.affiliation.join(', ') : ninja.personal.affiliation) : 
        'Unknown Affiliation';
        
    const titles = ninja.personal && ninja.personal.titles ? ninja.personal.titles.slice(0, 2).map(t => {
        // Strip Japanese unicode characters or messy scrapings if applicable
        return t.replace(/[\u3000-\u303F\u3040-\u309F\u30A0-\u30FF\uFF00-\uFFEF]/g, "").replace(/\?/g, "").trim();
    }).filter(t => t.length > 3) : [];
    
    container.innerHTML = `
        <div class="featured-image-container">
            ${imageSrc ? 
                `<img src="${imageSrc}" alt="${ninja.name}" onerror="this.onerror=null; this.parentNode.innerHTML=getFallbackImageHTML('${ninja.name}');">` : 
                getFallbackImageHTML(ninja.name)
            }
        </div>
        <div class="featured-content">
            <h4 class="featured-name">${ninja.name}</h4>
            <div class="featured-clan"><i class="fa-solid fa-shield"></i> ${clan}</div>
            <p class="featured-desc">
                ${titles.length > 0 ? `<strong>Titles:</strong> "${titles.join(', ')}"<br>` : ''}
                <strong>Affiliation:</strong> ${affiliation}<br>
                <strong>Jutsus:</strong> Master of ${ninja.jutsu ? ninja.jutsu.length : 0} legendary arts including ${ninja.jutsu ? ninja.jutsu.slice(0, 2).join(', ') : 'standard shinobi tactics'}.
            </p>
            <button class="btn btn-primary" id="view-featured-details-btn"><i class="fa-solid fa-scroll"></i> Read Shinobi Scroll</button>
        </div>
    `;
    
    document.getElementById('view-featured-details-btn').addEventListener('click', () => {
        openDetailModal(ninja.id);
    });
}

function renderClansGrid(container, clans) {
    container.innerHTML = '';
    clans.forEach(clan => {
        const card = document.createElement('div');
        card.className = 'directory-card';
        
        card.innerHTML = `
            <div class="directory-symbol"><i class="fa-solid fa-shield-halved"></i></div>
            <h3 class="directory-name">${clan.name}</h3>
            <div class="directory-count">${clan.characters ? clan.characters.length : 0} Shinobi Members</div>
        `;
        
        card.addEventListener('click', () => {
            // Apply filter and switch page
            state.selectedClan = clan.name;
            state.selectedVillage = '';
            document.getElementById('clan-filter-select').value = clan.name;
            document.getElementById('village-filter-select').value = '';
            
            navigateToView('characters');
        });
        
        container.appendChild(card);
    });
}

function renderVillagesGrid(container, villages) {
    container.innerHTML = '';
    villages.forEach(village => {
        const card = document.createElement('div');
        card.className = 'directory-card';
        
        card.innerHTML = `
            <div class="directory-symbol"><i class="fa-solid fa-mountain-sun"></i></div>
            <h3 class="directory-name">${village.name}</h3>
            <div class="directory-count">${village.characters ? village.characters.length : 0} Shinobi Residents</div>
        `;
        
        card.addEventListener('click', () => {
            // Apply filter and switch page
            state.selectedVillage = village.name;
            state.selectedClan = '';
            document.getElementById('village-filter-select').value = village.name;
            document.getElementById('clan-filter-select').value = '';
            
            navigateToView('characters');
        });
        
        container.appendChild(card);
    });
}

// --- DYNAMIC SHINOBI SCROLL MODAL CONTROLLER ---
async function openDetailModal(id) {
    const modal = document.getElementById('detail-modal');
    modal.classList.add('active');
    
    // Standard spinner resets
    document.getElementById('modal-ninja-image').src = '';
    document.getElementById('modal-ninja-name').textContent = 'Summoning Scroll...';
    document.getElementById('modal-ninja-clan').textContent = '';
    document.getElementById('modal-voice-jp').textContent = '---';
    document.getElementById('modal-voice-en').textContent = '---';
    
    // Select General tab by default
    document.querySelectorAll('.modal-tab-btn').forEach(btn => btn.classList.remove('active'));
    document.querySelectorAll('.modal-tab-pane').forEach(pane => pane.classList.remove('active'));
    document.querySelector('.modal-tab-btn[data-pane="tab-general"]').classList.add('active');
    document.getElementById('tab-general').classList.add('active');
    
    try {
        const ninja = await fetchCharacterDetails(id);
        if (!ninja) throw new Error("Character not found");
        
        // Identity details
        const imageSrc = (ninja.images && ninja.images.length > 0) ? ninja.images[0] : '';
        const name = ninja.name;
        const clan = ninja.personal && ninja.personal.clan ? `${ninja.personal.clan} Clan` : 'Shinobi';
        
        if (imageSrc) {
            const imgEl = document.getElementById('modal-ninja-image');
            imgEl.style.display = 'block';
            imgEl.src = imageSrc;
            imgEl.onerror = function() {
                this.onerror = null;
                this.parentNode.innerHTML = getFallbackImageHTML(name);
            };
        } else {
            document.getElementById('modal-ninja-image').parentNode.innerHTML = getFallbackImageHTML(name);
        }
        
        document.getElementById('modal-ninja-name').textContent = name;
        document.getElementById('modal-ninja-clan').textContent = clan;
        
        // Voice Actors
        if (ninja.voiceActors) {
            document.getElementById('modal-voice-jp').textContent = Array.isArray(ninja.voiceActors.japanese) ? 
                ninja.voiceActors.japanese[0] : (ninja.voiceActors.japanese || 'Unknown');
            document.getElementById('modal-voice-en').textContent = Array.isArray(ninja.voiceActors.english) ? 
                ninja.voiceActors.english[0] : (ninja.voiceActors.english || 'Unknown');
        } else {
            document.getElementById('modal-voice-jp').textContent = 'Unknown';
            document.getElementById('modal-voice-en').textContent = 'Unknown';
        }
        
        // Tab 1: Overview Panel
        const personal = ninja.personal || {};
        document.getElementById('info-birthdate').textContent = personal.birthdate || 'Unknown';
        document.getElementById('info-sex').textContent = personal.sex || 'Unknown';
        document.getElementById('info-bloodtype').textContent = personal.bloodType || 'Unknown';
        
        // Heights handling (could be string or object)
        let height = 'Unknown';
        if (personal.height) {
            height = typeof personal.height === 'string' ? personal.height : 
                (personal.height['Part II'] || personal.height['Part I'] || Object.values(personal.height)[0]);
        }
        document.getElementById('info-height').textContent = height;
        
        // Rank & Registration
        let ninjaRank = 'Unknown';
        if (ninja.rank && ninja.rank.ninjaRank) {
            ninjaRank = typeof ninja.rank.ninjaRank === 'string' ? ninja.rank.ninjaRank : 
                (ninja.rank.ninjaRank['Part II'] || ninja.rank.ninjaRank['Part I'] || Object.values(ninja.rank.ninjaRank)[0]);
        }
        document.getElementById('info-rank').textContent = ninjaRank;
        
        document.getElementById('info-registration').textContent = (ninja.rank && ninja.rank.ninjaRegistration) ? 
            ninja.rank.ninjaRegistration : 'Unregistered';
            
        let classification = 'Standard Shinobi';
        if (personal.classification) {
            classification = Array.isArray(personal.classification) ? personal.classification.join(', ') : personal.classification;
        }
        document.getElementById('info-classification').textContent = classification;
        
        // Tab 2: Jutsu & Nature
        const natureContainer = document.getElementById('nature-types-container');
        natureContainer.innerHTML = '';
        if (ninja.natureType && ninja.natureType.length > 0) {
            ninja.natureType.forEach(element => {
                const badge = document.createElement('span');
                badge.className = 'beast-badge';
                badge.innerHTML = `<i class="fa-solid fa-bolt-lightning"></i> ${element}`;
                natureContainer.appendChild(badge);
            });
        } else {
            natureContainer.innerHTML = '<span class="info-val empty">No special chakra nature releases registered</span>';
        }
        
        const jutsuContainer = document.getElementById('jutsus-container');
        jutsuContainer.innerHTML = '';
        if (ninja.jutsu && ninja.jutsu.length > 0) {
            ninja.jutsu.forEach(jutsu => {
                const item = document.createElement('div');
                item.className = 'bullet-item';
                item.innerHTML = `<i class="fa-solid fa-scroll"></i> <span>${jutsu}</span>`;
                jutsuContainer.appendChild(item);
            });
        } else {
            jutsuContainer.innerHTML = '<div class="bullet-item" style="grid-column: span 2;"><i class="fa-solid fa-info-circle"></i> <span>Standard Academy Taijutsu / Genjutsu tactics</span></div>';
        }
        
        // Tab 3: Debut Panel
        const debut = ninja.debut || {};
        document.getElementById('debut-manga').textContent = debut.manga || 'Not in Manga';
        document.getElementById('debut-anime').textContent = debut.anime || 'Not in Anime';
        document.getElementById('debut-movie').textContent = debut.movie || 'Not in Movie';
        document.getElementById('debut-game').textContent = debut.game || 'Not in Game';
        document.getElementById('debut-appearsin').textContent = debut.appearsIn ? debut.appearsIn : 'Anime / Manga / Game';
        
        // Tab 4: Relations (Affiliation, Teams, Tools)
        const affContainer = document.getElementById('affiliations-container');
        affContainer.innerHTML = '';
        if (personal.affiliation) {
            const affs = Array.isArray(personal.affiliation) ? personal.affiliation : [personal.affiliation];
            affs.forEach(aff => {
                const item = document.createElement('div');
                item.className = 'bullet-item';
                item.innerHTML = `<i class="fa-solid fa-torii-gate"></i> <span>${aff}</span>`;
                affContainer.appendChild(item);
            });
        } else {
            affContainer.innerHTML = '<div class="bullet-item"><i class="fa-solid fa-circle-question"></i> <span>Rogue / Unaffiliated</span></div>';
        }
        
        const teamContainer = document.getElementById('teams-container');
        teamContainer.innerHTML = '';
        if (personal.team) {
            const teams = Array.isArray(personal.team) ? personal.team : [personal.team];
            teams.forEach(team => {
                const item = document.createElement('div');
                item.className = 'bullet-item';
                item.innerHTML = `<i class="fa-solid fa-people-group"></i> <span>${team}</span>`;
                teamContainer.appendChild(item);
            });
        } else {
            teamContainer.innerHTML = '<div class="bullet-item"><i class="fa-solid fa-circle-xmark"></i> <span>No designated teams</span></div>';
        }
        
        const toolContainer = document.getElementById('tools-container');
        toolContainer.innerHTML = '';
        if (ninja.tools && ninja.tools.length > 0) {
            ninja.tools.forEach(tool => {
                const item = document.createElement('div');
                item.className = 'bullet-item';
                item.innerHTML = `<i class="fa-solid fa-hammer"></i> <span>${tool}</span>`;
                toolContainer.appendChild(item);
            });
        } else {
            toolContainer.innerHTML = '<div class="bullet-item" style="grid-column: span 2;"><i class="fa-solid fa-circle-info"></i> <span>Standard Kunai, Shuriken and Paper bombs</span></div>';
        }

    } catch (error) {
        console.error('Error rendering detail modal:', error);
        document.getElementById('modal-ninja-name').textContent = 'Scroll Summon Failed';
    }
}

function closeModal() {
    const modal = document.getElementById('detail-modal');
    modal.classList.remove('active');
}

// --- CORE UTILITY HELPER FUNCTIONS (FALLBACKS & INITIALS) ---

function getInitials(name) {
    if (!name) return 'S';
    return name.split(' ')
               .map(n => n[0])
               .slice(0, 2)
               .join('')
               .toUpperCase();
}

function getFallbackImageHTML(name) {
    const initials = getInitials(name);
    return `
        <div class="ninja-fallback-image">
            <i class="fa-solid fa-user-ninja ninja-fallback-icon"></i>
            <span style="font-weight: 700; text-transform: uppercase; font-size: 0.95rem; text-align: center; padding: 0 1rem; z-index:2;">${name}</span>
            <div class="ninja-fallback-initials">${initials}</div>
        </div>
    `;
}

// Dynamic DOM Node replacement fallbacks for image objects
function createFallbackImageNode(name) {
    const div = document.createElement('div');
    div.className = 'ninja-fallback-image';
    div.innerHTML = `
        <i class="fa-solid fa-user-ninja ninja-fallback-icon"></i>
        <span style="font-weight: 700; text-transform: uppercase; font-size: 0.95rem; text-align: center; padding: 0 1rem; z-index:2;">${name}</span>
        <div class="ninja-fallback-initials">${getInitials(name)}</div>
    `;
    return div;
}

function createFallbackMiniNode(name) {
    const div = document.createElement('div');
    div.className = 'mini-img';
    div.style.background = 'var(--accent)';
    div.style.display = 'flex';
    div.style.alignItems = 'center';
    div.style.justifyContent = 'center';
    div.style.color = 'var(--bg-primary)';
    div.style.fontWeight = '800';
    div.style.fontSize = '0.9rem';
    div.textContent = getInitials(name);
    return div;
}

function renderEmptyState(grid, title, description) {
    grid.innerHTML = `
        <div class="grid-empty-state">
            <i class="fa-solid fa-user-slash empty-icon"></i>
            <h3 class="empty-title">${title}</h3>
            <p class="empty-desc">${description}</p>
        </div>
    `;
}
