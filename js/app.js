import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js";
import { getAuth, signInWithPopup, signOut, GoogleAuthProvider } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js";
import { getFirestore, collection, addDoc, updateDoc, deleteDoc, doc, query, where, getDocs, orderBy, onSnapshot } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";

const firebaseConfig = {
    apiKey: "AIzaSyBD5qRBfxKbKcBY7UVXZIv6uz_nP7iCLwI",
    authDomain: "rederekt-74dce.firebaseapp.com",
    projectId: "rederekt-74dce",
    storageBucket: "rederekt-74dce.firebasestorage.app",
    messagingSenderId: "376628916452",
    appId: "1:376628916452:web:dee2964d365c4094743cf1",
    measurementId: "G-T99D2Z6292"
};

const AUTHORIZED_EMAIL = "nadiaseddiklaa@gmail.com";
const SLUG_CHARS = "abcdefghijklmnopqrstuvwxyz0123456789";

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const provider = new GoogleAuthProvider();

const loginScreen = document.getElementById('login-screen');
const dashboard = document.getElementById('dashboard');
const googleLoginBtn = document.getElementById('google-login-btn');
const logoutBtn = document.getElementById('logout-btn');
const userEmail = document.getElementById('user-email');
const createForm = document.getElementById('create-form');
const destUrl = document.getElementById('dest-url');
const slugInput = document.getElementById('slug-input');
const redirectsList = document.getElementById('redirects-list');
const searchInput = document.getElementById('search-input');
const statTotal = document.getElementById('stat-total');
const statActive = document.getElementById('stat-active');
const statInactive = document.getElementById('stat-inactive');
const toast = document.getElementById('toast');

let currentUser = null;
let allRedirects = [];

function showToast(msg, duration = 3000) {
    toast.textContent = msg;
    toast.classList.add('show');
    setTimeout(() => toast.classList.remove('show'), duration);
}

function generateSlug(length = 6) {
    let slug = '';
    for (let i = 0; i < length; i++) {
        slug += SLUG_CHARS.charAt(Math.floor(Math.random() * SLUG_CHARS.length));
    }
    return slug;
}

function getBaseUrl() {
    return window.location.origin;
}

function updateStats() {
    const total = allRedirects.length;
    const active = allRedirects.filter(r => r.active).length;
    statTotal.textContent = total;
    statActive.textContent = active;
    statInactive.textContent = total - active;
}

function renderRedirects(filter = '') {
    const filtered = filter
        ? allRedirects.filter(r => r.slug.includes(filter) || r.destinationUrl.includes(filter))
        : allRedirects;

    if (filtered.length === 0) {
        redirectsList.innerHTML = '<p class="empty-state">No redirects found.</p>';
        return;
    }

    redirectsList.innerHTML = filtered.map(r => `
        <div class="redirect-card ${r.active ? 'active' : 'inactive'}" data-id="${r.id}">
            <div class="redirect-info">
                <div class="redirect-slug">
                    <a href="${getBaseUrl()}/${r.slug}" target="_blank" class="slug-link">/${r.slug}</a>
                    <button class="btn-copy" onclick="copyLink('${r.slug}')" title="Copy link">&#128203;</button>
                </div>
                <div class="redirect-url">${r.destinationUrl}</div>
                <div class="redirect-date">Created ${new Date(r.createdAt).toLocaleDateString()}</div>
            </div>
            <div class="redirect-actions">
                <label class="toggle">
                    <input type="checkbox" ${r.active ? 'checked' : ''} onchange="toggleRedirect('${r.id}', this.checked)">
                    <span class="toggle-slider"></span>
                </label>
                <button class="btn-delete" onclick="deleteRedirect('${r.id}')" title="Delete">&#128465;</button>
            </div>
        </div>
    `).join('');
}

window.copyLink = function(slug) {
    const url = `${getBaseUrl()}/${slug}`;
    navigator.clipboard.writeText(url).then(() => {
        showToast('Link copied!');
    }).catch(() => {
        const ta = document.createElement('textarea');
        ta.value = url;
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
        showToast('Link copied!');
    });
};

window.toggleRedirect = async function(id, active) {
    try {
        await updateDoc(doc(db, 'redirects', id), { active });
        const r = allRedirects.find(r => r.id === id);
        if (r) r.active = active;
        updateStats();
        showToast(active ? 'Redirect enabled' : 'Redirect disabled');
    } catch (err) {
        console.error(err);
        showToast('Error updating redirect');
    }
};

window.deleteRedirect = async function(id) {
    if (!confirm('Delete this redirect?')) return;
    try {
        await deleteDoc(doc(db, 'redirects', id));
        allRedirects = allRedirects.filter(r => r.id !== id);
        renderRedirects(searchInput.value.trim().toLowerCase());
        updateStats();
        showToast('Redirect deleted');
    } catch (err) {
        console.error(err);
        showToast('Error deleting redirect');
    }
};

googleLoginBtn.addEventListener('click', async () => {
    try {
        const result = await signInWithPopup(auth, provider);
        const user = result.user;
        if (user.email !== AUTHORIZED_EMAIL) {
            await signOut(auth);
            showToast('Unauthorized email: ' + user.email);
            return;
        }
    } catch (err) {
        console.error(err);
        showToast('Login failed');
    }
});

logoutBtn.addEventListener('click', () => signOut(auth));

createForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const url = destUrl.value.trim();
    let slug = slugInput.value.trim().replace(/[^a-zA-Z0-9-_]/g, '');

    if (!url) return;

    if (!slug) {
        slug = generateSlug();
    }

    const exists = allRedirects.find(r => r.slug === slug);
    if (exists) {
        showToast('Slug already exists. Choose another.');
        return;
    }

    try {
        await addDoc(collection(db, 'redirects'), {
            slug,
            destinationUrl: url,
            active: true,
            createdAt: Date.now(),
            createdBy: currentUser.email
        });
        destUrl.value = '';
        slugInput.value = '';
        showToast('Redirect created! Link: ' + getBaseUrl() + '/' + slug);
    } catch (err) {
        console.error(err);
        showToast('Error creating redirect');
    }
});

searchInput.addEventListener('input', (e) => {
    renderRedirects(e.target.value.trim().toLowerCase());
});

auth.onAuthStateChanged((user) => {
    if (user && user.email === AUTHORIZED_EMAIL) {
        currentUser = user;
        loginScreen.style.display = 'none';
        dashboard.style.display = 'block';
        userEmail.textContent = user.email;

        const q = query(collection(db, 'redirects'), orderBy('createdAt', 'desc'));
        onSnapshot(q, (snapshot) => {
            allRedirects = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
            updateStats();
            renderRedirects(searchInput.value.trim().toLowerCase());
        });
    } else {
        currentUser = null;
        loginScreen.style.display = 'flex';
        dashboard.style.display = 'none';
    }
});
