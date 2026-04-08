(function () {
    const config = window.PAGE_CONFIG;
    const sharedMaxAgeSeconds = 60 * 60 * 24 * 7;

    if (!config) {
        throw new Error("PAGE_CONFIG is required");
    }

    function parseCookieString() {
        if (!document.cookie) {
            return {};
        }

        return document.cookie.split(";").reduce((accumulator, rawCookie) => {
            const trimmed = rawCookie.trim();
            const separatorIndex = trimmed.indexOf("=");

            if (separatorIndex === -1) {
                accumulator[trimmed] = "";
                return accumulator;
            }

            const key = trimmed.slice(0, separatorIndex);
            const value = trimmed.slice(separatorIndex + 1);
            accumulator[key] = value;
            return accumulator;
        }, {});
    }

    function readCookie(name) {
        const cookies = parseCookieString();
        if (!Object.prototype.hasOwnProperty.call(cookies, name)) {
            return null;
        }

        return cookies[name];
    }

    function parseLogCookie(name) {
        const rawValue = readCookie(name);

        if (!rawValue) {
            return [];
        }

        try {
            const parsed = JSON.parse(decodeURIComponent(rawValue));
            return Array.isArray(parsed) ? parsed : [];
        } catch (error) {
            return [];
        }
    }

    function writeCookie(name, value, options) {
        const attributes = [
            `${name}=${encodeURIComponent(JSON.stringify(value))}`,
            `Max-Age=${sharedMaxAgeSeconds}`,
            "Path=/",
            "SameSite=Lax",
            "Secure"
        ];

        if (options && options.domain) {
            attributes.push(`Domain=${options.domain}`);
        }

        document.cookie = attributes.join("; ");
    }

    function clearCookie(name, options) {
        const attributes = [
            `${name}=`,
            "Max-Age=0",
            "Path=/",
            "SameSite=Lax",
            "Secure"
        ];

        if (options && options.domain) {
            attributes.push(`Domain=${options.domain}`);
        }

        document.cookie = attributes.join("; ");
    }

    function detectClientName(userAgent) {
        const checks = [
            { label: "Instagram in-app browser", pattern: /Instagram/i },
            { label: "Facebook in-app browser", pattern: /FBAN|FBAV/i },
            { label: "TikTok in-app browser", pattern: /TikTok/i },
            { label: "Snap in-app browser", pattern: /Snapchat/i },
            { label: "Pinterest in-app browser", pattern: /Pinterest/i },
            { label: "Edge", pattern: /EdgA|EdgiOS|Edg\//i },
            { label: "Firefox", pattern: /FxiOS|Firefox/i },
            { label: "Chrome", pattern: /CriOS|Chrome/i },
            { label: "Safari", pattern: /Safari/i }
        ];

        const match = checks.find((candidate) => candidate.pattern.test(userAgent));
        return match ? match.label : "Unknown client";
    }

    function inferOs(platform, userAgent) {
        if (/Android/i.test(userAgent)) {
            return "Android";
        }

        if (/iPhone|iPad|iPod/i.test(userAgent)) {
            return "iOS";
        }

        if (/Win/i.test(platform)) {
            return "Windows";
        }

        if (/Mac/i.test(platform)) {
            return "macOS";
        }

        if (/Linux/i.test(platform)) {
            return "Linux";
        }

        return "Unknown OS";
    }

    function buildVisitRecord() {
        const userAgent = navigator.userAgent;
        const platform = navigator.platform || "unknown";

        return {
            sourceHost: config.pageHost,
            sourcePage: config.pageLabel,
            client: detectClientName(userAgent),
            os: inferOs(platform, userAgent),
            userAgent,
            platform,
            language: navigator.language,
            viewport: `${window.innerWidth}x${window.innerHeight}`,
            screen: `${window.screen.width}x${window.screen.height}`,
            pixelRatio: window.devicePixelRatio || 1,
            timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
            cookiesEnabled: navigator.cookieEnabled,
            referrer: document.referrer || "",
            timestamp: new Date().toISOString()
        };
    }

    function trimLog(entries) {
        const copy = entries.slice(-12);

        while (encodeURIComponent(JSON.stringify(copy)).length > 3200) {
            copy.shift();
        }

        return copy;
    }

    function appendVisit() {
        const record = buildVisitRecord();
        const hostLog = trimLog(parseLogCookie(config.hostCookieName).concat(record));
        const sharedLog = trimLog(parseLogCookie(config.sharedCookieName).concat(record));

        writeCookie(config.hostCookieName, hostLog);
        writeCookie(config.sharedCookieName, sharedLog, { domain: config.sharedCookieDomain });

        render();
    }

    function buildEnvironment() {
        return {
            host: window.location.host,
            href: window.location.href,
            referrer: document.referrer || "",
            client: detectClientName(navigator.userAgent),
            os: inferOs(navigator.platform || "", navigator.userAgent),
            userAgent: navigator.userAgent,
            platform: navigator.platform,
            language: navigator.language,
            timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
            cookieEnabled: navigator.cookieEnabled,
            viewport: `${window.innerWidth}x${window.innerHeight}`,
            screen: `${window.screen.width}x${window.screen.height}`,
            pixelRatio: window.devicePixelRatio || 1
        };
    }

    function buildSummary(hostLog, sharedLog, otherHostCookieVisible) {
        return {
            generatedAt: new Date().toISOString(),
            currentPage: config.pageHost,
            otherPage: config.otherHost,
            environment: buildEnvironment(),
            results: {
                currentHostCookieVisible: hostLog.length > 0,
                otherHostCookieVisible,
                sharedCookieVisible: sharedLog.length > 0,
                sharedCookieContainsOtherPageEntry: sharedLog.some((entry) => entry.sourceHost === config.otherHost)
            },
            hostLogEntries: hostLog,
            sharedLogEntries: sharedLog
        };
    }

    function renderReport(summary) {
        const report = document.getElementById("report");
        const items = [
            {
                label: "This page can read its own host-only cookie",
                value: summary.results.currentHostCookieVisible ? "Yes" : "No",
                pass: summary.results.currentHostCookieVisible
            },
            {
                label: "This page can read the other page's host-only cookie",
                value: summary.results.otherHostCookieVisible ? "Yes" : "No",
                pass: !summary.results.otherHostCookieVisible
            },
            {
                label: "This page can read the shared site cookie",
                value: summary.results.sharedCookieVisible ? "Yes" : "No",
                pass: summary.results.sharedCookieVisible
            },
            {
                label: "Shared site cookie contains an entry from the other page",
                value: summary.results.sharedCookieContainsOtherPageEntry ? "Yes" : "No",
                pass: summary.results.sharedCookieContainsOtherPageEntry
            }
        ];

        report.innerHTML = items.map((item) => {
            const cssClass = item.pass ? "pill pass" : "pill fail";
            return `<div class="${cssClass}"><strong>${item.label}:</strong> ${item.value}</div>`;
        }).join("");
    }

    function render() {
        const hostLog = parseLogCookie(config.hostCookieName);
        const sharedLog = parseLogCookie(config.sharedCookieName);
        const otherHostCookieVisible = Boolean(readCookie(config.otherHostCookieName));
        const summary = buildSummary(hostLog, sharedLog, otherHostCookieVisible);

        document.getElementById("environment").textContent = JSON.stringify(buildEnvironment(), null, 2);
        document.getElementById("cookieStore").textContent = document.cookie || "(no visible cookies)";
        document.getElementById("hostLog").textContent = JSON.stringify(hostLog, null, 2);
        document.getElementById("sharedLog").textContent = JSON.stringify(sharedLog, null, 2);
        document.getElementById("summary").textContent = JSON.stringify(summary, null, 2);
        renderReport(summary);
    }

    function copySummary() {
        const summary = document.getElementById("summary").textContent;

        if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(summary).catch(function () {});
        }
    }

    function bindEvents() {
        document.getElementById("recordVisitBtn").addEventListener("click", appendVisit);
        document.getElementById("refreshBtn").addEventListener("click", render);
        document.getElementById("visitOtherBtn").addEventListener("click", function () {
            window.location.href = config.otherUrl;
        });
        document.getElementById("copySummaryBtn").addEventListener("click", copySummary);
        document.getElementById("clearHostBtn").addEventListener("click", function () {
            clearCookie(config.hostCookieName);
            render();
        });
        document.getElementById("clearSharedBtn").addEventListener("click", function () {
            clearCookie(config.sharedCookieName, { domain: config.sharedCookieDomain });
            render();
        });
    }

    document.addEventListener("DOMContentLoaded", function () {
        bindEvents();
        render();
    });
}());
