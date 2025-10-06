// CodeFlow - Smart Invite Network
// Main JavaScript File

class CodeFlow {
    constructor() {
        this.apiBase = '/.netlify/functions';
        this.codes = [];
        this.users = [];
        this.trustLevels = new Map();
        this.maxUsesPerCode = 4;
        
        this.init();
    }

    init() {
        this.setupNavigation();
        this.loadData();
        this.startAnimations();
        this.updateStats();
        
        // Set up event listeners
        document.getElementById('getCodeBtn').addEventListener('click', () => this.showPage('rules-page'));
        
        // Donate button on home page
        const donateBtn = document.getElementById('donateBtn');
        if (donateBtn) {
            donateBtn.addEventListener('click', () => this.showPage('donate'));
        }
        
        // Deal button on rules page
        const dealBtn = document.getElementById('dealBtn');
        if (dealBtn) {
            dealBtn.addEventListener('click', () => this.getCode());
        }
        
        // Back button on rules page
        const backBtn = document.getElementById('backBtn');
        if (backBtn) {
            backBtn.addEventListener('click', () => this.showPage('home'));
        }
        
        // Donate form
        const donateForm = document.getElementById('donateForm');
        if (donateForm) {
            donateForm.addEventListener('submit', (e) => this.donateCode(e));
        }
        
        // Update stats every 5 seconds
        setInterval(() => this.updateStats(), 5000);
    }

    setupNavigation() {
        // Handle navigation clicks
        document.querySelectorAll('.nav-link').forEach(link => {
            link.addEventListener('click', (e) => {
                e.preventDefault();
                const targetId = link.getAttribute('href').substring(1);
                this.showPage(targetId);
            });
        });
    }

    showPage(pageId) {
        // Hide all pages
        document.querySelectorAll('.page').forEach(page => {
            page.classList.remove('active');
        });
        
        // Show target page
        document.getElementById(pageId).classList.add('active');
        
        // Update active nav link
        document.querySelectorAll('.nav-link').forEach(link => {
            link.classList.remove('active');
        });
        
        document.querySelector(`[href="#${pageId}"]`).classList.add('active');
    }

    // Code Management
    addCode(code, donorTrust = 1) {
        const newCode = {
            id: Date.now() + Math.random(),
            code: code,
            uses: 0,
            maxUses: this.maxUsesPerCode,
            donatedAt: new Date().toISOString(),
            donorTrust: donorTrust,
            isValid: true
        };
        
        this.codes.push(newCode);
        this.saveData();
        return newCode;
    }

    getAvailableCodes() {
        return this.codes.filter(code => code.uses < code.maxUses && code.isValid);
    }

    getCode() {
        // Call backend to allocate a code atomically
        fetch(`${this.apiBase}/codes-get`, { method: 'POST' })
            .then(async (res) => {
                if (!res.ok) throw new Error(await res.text());
                return res.json();
            })
            .then((data) => {
                if (!data || !data.code) {
                    this.showNotification('No codes available right now. Please try again later.', 'warning');
                    return;
                }
                this.showNotification(`Here's your invite code: <strong>${data.code}</strong>`, 'success');
                this.updateStats();
            })
            .catch((err) => {
                this.showNotification(`Error getting code: ${err.message}`, 'error');
            });
    }

    selectOptimalCode(codes) {
        // AI Flow Engine: Prioritize codes from trusted donors with fewer uses
        let bestCode = codes[0];
        let bestScore = 0;
        
        codes.forEach(code => {
            const trustWeight = code.donorTrust * 0.4;
            const usageWeight = (1 - (code.uses / code.maxUses)) * 0.6;
            const score = trustWeight + usageWeight;
            
            if (score > bestScore) {
                bestScore = score;
                bestCode = code;
            }
        });
        
        return bestCode;
    }

    donateCode(e) {
        e.preventDefault();
        
        const codeInput = document.getElementById('inviteCode');
        const code = codeInput.value.trim();
        
        if (!code) {
            this.showNotification('Please enter an invite code.', 'error');
            return;
        }

        if (!this.validateCode(code)) {
            this.showNotification('Invalid code format. Please check and try again.', 'error');
            return;
        }

        fetch(`${this.apiBase}/codes-donate`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ code })
        })
        .then(async (res) => {
            if (!res.ok) throw new Error(await res.text());
            return res.json();
        })
        .then((data) => {
            if (data && data.ok) {
                codeInput.value = '';
                this.showNotification('Thank you for donating! Your code has been added to the network.', 'success');
                this.updateStats();
            } else {
                const msg = data?.message || 'Unable to add code';
                this.showNotification(msg, 'warning');
            }
        })
        .catch((err) => {
            this.showNotification(`Error donating code: ${err.message}`, 'error');
        });
    }

    validateCode(code) {
        // Simple validation - in a real app, this would be more sophisticated
        return code.length >= 8 && /^[A-Za-z0-9-_]+$/.test(code);
    }

    recycleCodes() {
        // Remove codes that have reached max uses
        this.codes = this.codes.filter(code => {
            if (code.uses >= code.maxUses) {
                // Increase donor trust for successful codes
                const currentTrust = this.trustLevels.get('anonymous') || 1;
                this.trustLevels.set('anonymous', Math.min(currentTrust + 0.1, 5));
                return false;
            }
            return true;
        });
        
        this.saveData();
    }

    // Data Management
    saveData() {
        localStorage.setItem('codeflow-codes', JSON.stringify(this.codes));
        localStorage.setItem('codeflow-users', JSON.stringify(this.users));
        localStorage.setItem('codeflow-trust', JSON.stringify(Array.from(this.trustLevels.entries())));
    }

    loadData() {
        const codesData = localStorage.getItem('codeflow-codes');
        const usersData = localStorage.getItem('codeflow-users');
        const trustData = localStorage.getItem('codeflow-trust');
        
        if (codesData) {
            this.codes = JSON.parse(codesData);
        }
        
        if (usersData) {
            this.users = JSON.parse(usersData);
        }
        
        if (trustData) {
            this.trustLevels = new Map(JSON.parse(trustData));
        }
        
        // Recycle old codes on load
        this.recycleCodes();
    }

    // UI Updates
    updateStats() {
        fetch(`${this.apiBase}/stats`)
            .then(async (res) => {
                if (!res.ok) throw new Error(await res.text());
                return res.json();
            })
            .then(({ availableCount, totalDonations, successRate, usersOnline }) => {
                const invitesCount = document.getElementById('invitesCount');
                if (invitesCount) invitesCount.textContent = availableCount ?? 0;

                const usersOnlineEl = document.getElementById('usersOnline');
                if (usersOnlineEl) usersOnlineEl.textContent = usersOnline ?? 0;
                const usersOnlineEl2 = document.getElementById('usersOnline2');
                if (usersOnlineEl2) usersOnlineEl2.textContent = usersOnline ?? 0;

                const activeCodesCount = document.getElementById('activeCodesCount');
                if (activeCodesCount) activeCodesCount.textContent = availableCount ?? 0;

                const totalDonationsEl = document.getElementById('totalDonations');
                if (totalDonationsEl) totalDonationsEl.textContent = totalDonations ?? 0;

                const successRateEl = document.getElementById('successRate');
                if (successRateEl) successRateEl.textContent = (successRate ?? 0) + '%';
            })
            .catch(() => {
                // fail silently to avoid UI noise
            });
    }

    showNotification(message, type = 'info') {
        // Create notification element
        const notification = document.createElement('div');
        notification.className = `notification notification-${type}`;
        notification.innerHTML = message;
        
        // Style notification
        Object.assign(notification.style, {
            position: 'fixed',
            top: '20px',
            right: '20px',
            padding: '1rem 1.5rem',
            borderRadius: '8px',
            color: 'white',
            fontWeight: '500',
            zIndex: '1000',
            opacity: '0',
            transform: 'translateY(-20px)',
            transition: 'all 0.3s ease',
            maxWidth: '400px'
        });
        
        // Set background color based on type
        const colors = {
            success: '#10b981',
            error: '#ef4444',
            warning: '#f59e0b',
            info: '#3b82f6'
        };
        
        notification.style.backgroundColor = colors[type] || colors.info;
        
        document.body.appendChild(notification);
        
        // Animate in
        setTimeout(() => {
            notification.style.opacity = '1';
            notification.style.transform = 'translateY(0)';
        }, 100);
        
        // Remove after 5 seconds
        setTimeout(() => {
            notification.style.opacity = '0';
            notification.style.transform = 'translateY(-20px)';
            setTimeout(() => {
                document.body.removeChild(notification);
            }, 300);
        }, 5000);
    }

    // Animation Control
    startAnimations() {
        // Add CSS for neural network animation
        const style = document.createElement('style');
        style.textContent = `
            .notification {
                box-shadow: 0 8px 32px rgba(0, 0, 0, 0.3);
            }
        `;
        document.head.appendChild(style);
    }
}

// Initialize the application when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    window.codeFlow = new CodeFlow();
});

// Add some demo codes for testing
window.addDemoCodes = function() {
    const demoCodes = [
        'DEMO-CODE-001',
        'TEST-INVITE-002',
        'BETA-ACCESS-003',
        'EARLY-USER-004'
    ];
    
    demoCodes.forEach(code => {
        window.codeFlow.addCode(code, 2);
    });
    
    window.codeFlow.updateStats();
    window.codeFlow.showNotification('Demo codes added for testing!', 'success');
};
