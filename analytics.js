/* global window, document */
(function bootstrapAnalytics() {
    const defaultConfig = {
        ga4MeasurementId: "",
        debugMode: false
    };

    const config = Object.assign({}, defaultConfig, window.ANALYTICS_CONFIG || {});
    const measurementId = String(config.ga4MeasurementId || "").trim();

    if (!measurementId) {
        console.info("[analytics] GA4 disabled: set GA4_MEASUREMENT_ID and regenerate analytics-config.js");
        window.trackEvent = function trackEventMock(eventName, payload) {
            console.info(`[analytics:disabled] ${eventName}`, payload || {});
        };
        return;
    }

    window.dataLayer = window.dataLayer || [];
    window.gtag = window.gtag || function gtag() {
        window.dataLayer.push(arguments);
    };

    const gaScript = document.createElement("script");
    gaScript.async = true;
    gaScript.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(measurementId)}`;
    document.head.appendChild(gaScript);

    window.gtag("js", new Date());
    window.gtag("config", measurementId, {
        send_page_view: true,
        debug_mode: Boolean(config.debugMode)
    });

    window.trackEvent = function trackEvent(eventName, payload) {
        window.gtag("event", eventName, payload || {});
    };
})();
