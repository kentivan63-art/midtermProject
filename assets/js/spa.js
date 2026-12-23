/*
 * Groovify SPA router.
 * Intercepts navigation between app-shell pages, fetches the target page,
 * and swaps only <main class="main"> content — the sidebar and the
 * persistent footer player (assets/js/player.js) are never reloaded,
 * so music keeps playing across page changes.
 *
 * Pages remain fully functional without JS: every page is still a
 * complete standalone document. This is progressive enhancement.
 */
(function () {
    "use strict";

    var app = document.querySelector(".app");
    if (!app) return; // not an app-shell page — normal navigation

    var main = app.querySelector("main.main") || app.querySelector(".main");
    var sidebar = app.querySelector(".sidebar");
    if (!main) return;

    // Only these pages participate in SPA swaps. Everything else
    // (logout, login, landing, auth, API endpoints) uses full loads.
    var SHELL_PAGE = /^(dashboard|library|playlist|updates|admin_updates|view_playlist)\.php$/;

    var loadedExternalScripts = {};
    Array.prototype.forEach.call(document.querySelectorAll("script[src]"), function (s) {
        try { loadedExternalScripts[new URL(s.src, location.href).pathname] = true; } catch (e) {}
    });

    // Mark this page's own head styles as SPA-managed so they get
    // replaced on the first navigation. dashboard.css is the shared
    // base stylesheet present on every shell page — keep it.
    document.querySelectorAll("head style").forEach(function (s) {
        s.setAttribute("data-spa", "");
    });
    document.querySelectorAll("head link[rel='stylesheet']").forEach(function (l) {
        var href = l.getAttribute("href") || "";
        if (href.indexOf("dashboard.css") === -1) l.setAttribute("data-spa", "");
    });

    function pageKey(url) {
        try {
            var p = new URL(url, location.href).pathname;
            return p.substring(p.lastIndexOf("/") + 1).split("?")[0];
        } catch (e) {
            return "";
        }
    }

    function isShellUrl(href) {
        if (!href) return false;
        if (/^(https?:|mailto:|tel:|javascript:)/i.test(href)) return false;
        if (href.charAt(0) === "#") return false;
        return SHELL_PAGE.test(pageKey(href));
    }

    function evalInlineScript(code) {
        // Function scope prevents top-level const/let collisions
        // when the same inline script runs on repeated visits.
        try {
            new Function(code)();
        } catch (err) {
            console.error("SPA inline script error:", err);
        }
    }

    function loadExternalScript(src) {
        return new Promise(function (resolve, reject) {
            var s = document.createElement("script");
            s.src = src;
            s.onload = function () { resolve(); };
            s.onerror = function () { reject(new Error("Failed to load " + src)); };
            document.body.appendChild(s);
        });
    }

    // Run a fetched document's scripts in order: inline scripts are
    // eval'd, external scripts are injected only if not already loaded.
    async function runScripts(doc) {
        var scripts = Array.prototype.slice.call(doc.querySelectorAll("script"));
        for (var i = 0; i < scripts.length; i++) {
            var s = scripts[i];
            var src = s.getAttribute("src");
            if (src) {
                var path;
                try { path = new URL(src, location.href).pathname; } catch (e) { continue; }
                if (!loadedExternalScripts[path]) {
                    loadedExternalScripts[path] = true;
                    try {
                        await loadExternalScript(src);
                    } catch (err) {
                        console.error(err);
                    }
                }
            } else if (s.textContent && s.textContent.trim()) {
                evalInlineScript(s.textContent);
            }
        }
    }

    function setActiveNav(key) {
        if (!sidebar) return;
        sidebar.querySelectorAll(".nav-item").forEach(function (a) {
            a.classList.toggle("active", pageKey(a.getAttribute("href")) === key);
        });
    }

    // Pages like updates.php / admin_updates.php keep page-specific rules
    // in <style> blocks (and extra <link> stylesheets) inside <head>.
    // Since we only swap <main>, those must be synced manually or the
    // page renders unstyled after an SPA navigation.
    function syncHeadStyles(doc) {
        // Drop styles injected by previous SPA navigations.
        document.querySelectorAll("style[data-spa], link[data-spa]").forEach(function (n) {
            n.parentNode.removeChild(n);
        });

        var existingHrefs = {};
        document.querySelectorAll("link[rel='stylesheet']").forEach(function (l) {
            try { existingHrefs[new URL(l.href, location.href).href] = true; } catch (e) {}
        });

        var nodes = doc.querySelectorAll("head style, head link[rel='stylesheet']");
        for (var i = 0; i < nodes.length; i++) {
            var node = nodes[i];
            if (node.tagName === "LINK") {
                var href;
                try { href = new URL(node.getAttribute("href"), location.href).href; } catch (e) { continue; }
                if (existingHrefs[href]) continue; // already loaded
                existingHrefs[href] = true;
            }
            var clone = node.cloneNode(true);
            clone.setAttribute("data-spa", "");
            document.head.appendChild(clone);
        }
    }

    // Swap the page content from a fetched full HTML document.
    async function applyDocument(html, url, push) {
        var doc;
        try {
            doc = new DOMParser().parseFromString(html, "text/html");
        } catch (e) {
            location.href = url;
            return;
        }

        var newMain = doc.querySelector("main.main") || doc.querySelector(".main");
        if (!newMain) {
            // Not a shell page (e.g. redirected to login) — full load.
            location.href = url;
            return;
        }

        var key = pageKey(url);

        syncHeadStyles(doc);
        main.innerHTML = newMain.innerHTML;
        if (doc.title) document.title = doc.title;
        setActiveNav(key);

        if (push) {
            history.pushState({ spaUrl: url }, "", url);
        }

        await runScripts(doc);

        // Let the page's init hook re-bind controls inside the new <main>.
        if (window.GroovifyPlayer) window.GroovifyPlayer.onStateChange = null;
        if (window.GroovifyPages && typeof window.GroovifyPages[key] === "function") {
            try { window.GroovifyPages[key](); } catch (err) {
                console.error("Page init error (" + key + "):", err);
            }
        }

        window.scrollTo(0, 0);
    }

    async function navigate(url, push) {
        try {
            var res = await fetch(url, {
                headers: { "X-Requested-With": "XMLHttpRequest" },
                credentials: "same-origin"
            });
            if (!res.ok) throw new Error("HTTP " + res.status);
            var html = await res.text();
            await applyDocument(html, url, push !== false);
        } catch (err) {
            // Any failure falls back to a normal full-page load.
            location.href = url;
        }
    }

    // Intercept clicks on shell-page links inside the app.
    document.addEventListener("click", function (e) {
        var a = e.target.closest ? e.target.closest("a[href]") : null;
        if (!a || !app.contains(a)) return;
        var href = a.getAttribute("href");
        if (!isShellUrl(href)) return;
        e.preventDefault();
        navigate(href, true);
    });

    // Intercept POST forms inside <main> (create/delete playlist, admin
    // updates) so they also preserve playback. The fetch follows redirects,
    // and res.url reflects the final page (e.g. library.php after delete).
    main.addEventListener("submit", function (e) {
        var form = e.target;
        if (!form || (form.getAttribute("method") || "get").toLowerCase() !== "post") return;
        var action = form.getAttribute("action") || location.href;
        var key = pageKey(action);
        // Only intercept forms that stay inside the shell.
        if (!SHELL_PAGE.test(key) && pageKey(location.href) !== key) return;
        e.preventDefault();
        (async function () {
            try {
                var res = await fetch(action, {
                    method: "POST",
                    body: new FormData(form),
                    credentials: "same-origin",
                    redirect: "follow"
                });
                var html = await res.text();
                var finalUrl = res.url || action;
                await applyDocument(html, finalUrl, true);
            } catch (err) {
                form.submit(); // fallback: real submit
            }
        })();
    });

    // Back/forward buttons.
    window.addEventListener("popstate", function () {
        navigate(location.href, false);
    });

    // First load: run the current page's init hook (scripts at the end of
    // each page register themselves into window.GroovifyPages).
    document.addEventListener("DOMContentLoaded", function () {
        var key = pageKey(location.href);
        if (window.GroovifyPlayer) window.GroovifyPlayer.onStateChange = null;
        if (window.GroovifyPages && typeof window.GroovifyPages[key] === "function") {
            try { window.GroovifyPages[key](); } catch (err) {
                console.error("Page init error (" + key + "):", err);
            }
        }
    });
})();
