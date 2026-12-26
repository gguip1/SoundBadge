"use client";

import { useReducer, useEffect, useState, useMemo, useSyncExternalStore } from "react";
import {
  builderReducer,
  initialState,
  buildCardUrl,
  getStyleCapabilities,
  useDebounce,
  type ThemesResponse,
} from "@/lib/builder-utils";

import UrlInput from "./builder/UrlInput";
import StyleSelector from "./builder/StyleSelector";
import LayoutSelector from "./builder/LayoutSelector";
import VariantSelector from "./builder/VariantSelector";
import OptionsInput from "./builder/OptionsInput";
import CardPreview from "./preview/CardPreview";
import EmbedCode from "./preview/EmbedCode";

const darkModeQuery = "(prefers-color-scheme: dark)";

function subscribeToColorScheme(onChange: () => void) {
  const query = window.matchMedia(darkModeQuery);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

function useBuilderTheme() {
  const prefersDark = useSyncExternalStore(
    subscribeToColorScheme,
    () => window.matchMedia(darkModeQuery).matches,
    () => true,
  );
  const [override, setOverride] = useState<boolean | null>(null);
  const dark = override ?? prefersDark;
  return { dark, toggle: () => setOverride(!dark) };
}

export default function BuilderPage() {
  const { dark, toggle } = useBuilderTheme();
  const [state, dispatch] = useReducer(builderReducer, initialState);
  const [themes, setThemes] = useState<ThemesResponse | null>(null);

  // Fetch themes on mount
  useEffect(() => {
    fetch("/api/themes")
      .then((res) => res.json())
      .then((data: ThemesResponse) => setThemes(data))
      .catch(() => {});
  }, []);

  // Compute base URL (client-side only)
  const baseUrl = typeof window !== "undefined" ? window.location.origin : "";

  // Build URLs
  const previewUrl = useMemo(
    () => buildCardUrl(state, baseUrl, { cacheBuster: true }),
    [state, baseUrl],
  );
  const embedUrl = useMemo(() => buildCardUrl(state, baseUrl), [state, baseUrl]);

  // Debounce preview
  const debouncedPreviewUrl = useDebounce(previewUrl, 500);

  // Capabilities
  const capabilities = useMemo(
    () => getStyleCapabilities(state, themes),
    [state, themes],
  );

  const showLayout = capabilities.supportsLayout;
  const showVariant = capabilities.variants.length > 0;

  // First valid YouTube URL for embed link
  const firstYoutubeUrl = useMemo(
    () => state.urls.find((u) => u.trim()) || undefined,
    [state.urls],
  );

  return (
    <div className={`builder min-h-screen bg-surface text-text-primary ${dark ? "dark" : ""}`}>
      {/* Header */}
      <header className="border-b border-border-subtle">
        <div className="mx-auto max-w-6xl px-4 py-4 sm:px-6">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-xl font-bold">SoundBadge</h1>
              <p className="text-sm text-text-muted">Your code has a soundtrack.</p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-label="다크 모드"
                aria-pressed={dark}
                title={dark ? "라이트 모드로 전환" : "다크 모드로 전환"}
                onClick={toggle}
                className="rounded-lg border border-border-default p-2 text-text-secondary transition-colors hover:text-text-primary focus-visible:outline-2 focus-visible:outline-accent"
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                  {dark ? (
                    <>
                      <circle cx="12" cy="12" r="4" />
                      <path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5" />
                    </>
                  ) : (
                    <path d="M20.5 14A9 9 0 0 1 10 3.5 9 9 0 1 0 20.5 14Z" />
                  )}
                </svg>
              </button>
              <a
                href="https://github.com/gguip1/SoundBadge"
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-lg border border-border-default px-3 py-1.5 text-sm text-text-secondary hover:text-text-primary transition-colors"
              >
                GitHub
              </a>
            </div>
          </div>
        </div>
      </header>

      {/* Main */}
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <div className="flex flex-col-reverse lg:flex-row lg:gap-8">
          {/* Left: Form */}
          <div className="w-full lg:w-[420px] shrink-0 space-y-6 mt-6 lg:mt-0">
            <UrlInput
              urls={state.urls}
              maxTracks={capabilities.maxTracks}
              supportsMultiTrack={capabilities.maxTracks > 1}
              dispatch={dispatch}
            />

            <StyleSelector
              state={state}
              themes={themes}
              dispatch={dispatch}
            />

            {showLayout && (
              <LayoutSelector
                layout={state.layout}
                dispatch={dispatch}
              />
            )}

            {showVariant && (
              <VariantSelector
                variants={capabilities.variants}
                selected={state.variant}
                dispatch={dispatch}
              />
            )}

            <OptionsInput
              tags={state.tags}
              label={state.label}
              disableTags={!capabilities.supportsTags}
              disableLabel={!capabilities.supportsLabel}
              dispatch={dispatch}
            />
          </div>

          {/* Right: Preview (sticky) */}
          <div className="flex-1 lg:sticky lg:top-8 lg:self-start space-y-6">
            <CardPreview previewUrl={debouncedPreviewUrl} />
            <EmbedCode embedUrl={embedUrl} youtubeUrl={firstYoutubeUrl} />
          </div>
        </div>
      </main>
    </div>
  );
}
