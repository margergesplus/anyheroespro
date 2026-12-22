/**
 * ═══════════════════════════════════════════════════════════════
 * anyheroespro — Add Captions (anyheroespro Native CEP Engine)
 * 100% Client-Side Visual Styling & Direct AI Tab Integration
 * ═══════════════════════════════════════════════════════════════
 */

(function () {
    'use strict';

    // ── 1. Global State & Presets ──
    window.g_captions_styled = {
        originalCaptions: null,
        editedCaptions: { chunks: [] },
        language: 'ar',
        languageDirection: 'RTL',
        focusedCaptionChunkIndex: 0,
        focusedCaptionWordIndex: 0,
        editHistory: [],
        editHistoryIndex: -1,
        _isLoadingFromAnyheroespro: false,
        pushHistory: function () {
            var snapshot = JSON.parse(JSON.stringify(this.editedCaptions.chunks || []));
            if (this.editHistoryIndex < this.editHistory.length - 1) {
                this.editHistory = this.editHistory.slice(0, this.editHistoryIndex + 1);
            }
            this.editHistory.push(snapshot);
            if (this.editHistory.length > 50) this.editHistory.shift();
            this.editHistoryIndex = this.editHistory.length - 1;
            this.updateUndoRedoButtons();
            if (!this._isLoadingFromAnyheroespro && window.AnyheroesproLiveCaptionStudio && typeof window.AnyheroesproLiveCaptionStudio.syncFromAddCaptionsChunks === 'function') {
                try { window.AnyheroesproLiveCaptionStudio.syncFromAddCaptionsChunks(this.editedCaptions.chunks); } catch (_) {}
            }
        },
        loadPreviousEditedCaptions: function () {
            if (this.editHistoryIndex > 0) {
                this.editHistoryIndex--;
                this.editedCaptions.chunks = JSON.parse(JSON.stringify(this.editHistory[this.editHistoryIndex]));
                renderCaptionsPreview();
                renderTranscriptEditor();
                this.updateUndoRedoButtons();
                if (window.AnyheroesproLiveCaptionStudio && typeof window.AnyheroesproLiveCaptionStudio.syncFromAddCaptionsChunks === 'function') {
                    try { window.AnyheroesproLiveCaptionStudio.syncFromAddCaptionsChunks(this.editedCaptions.chunks); } catch (_) {}
                }
            }
        },
        loadNextEditedCaptions: function () {
            if (this.editHistoryIndex < this.editHistory.length - 1) {
                this.editHistoryIndex++;
                this.editedCaptions.chunks = JSON.parse(JSON.stringify(this.editHistory[this.editHistoryIndex]));
                renderCaptionsPreview();
                renderTranscriptEditor();
                this.updateUndoRedoButtons();
                if (window.AnyheroesproLiveCaptionStudio && typeof window.AnyheroesproLiveCaptionStudio.syncFromAddCaptionsChunks === 'function') {
                    try { window.AnyheroesproLiveCaptionStudio.syncFromAddCaptionsChunks(this.editedCaptions.chunks); } catch (_) {}
                }
            }
        },
        updateUndoRedoButtons: function () {
            $('#captions-graphics-undo-button').prop('disabled', this.editHistoryIndex <= 0);
            $('#captions-graphics-redo-button').prop('disabled', this.editHistoryIndex >= this.editHistory.length - 1);
            $('#button-captions-graphics-review-transcript-reset').prop('disabled', !this.originalCaptions || this.editHistory.length <= 1);
        }
    };

    window.g_caption_render_params = {};
    window.caption_pickrs = {};
    var _activeCaptionPresetName = 'anyheroespro Smart Box 👑 (Golden Standard)';
    var _isApplyingPresetBatch = false;

    var PRESET_BASELINE_DEFAULTS = {
        '#select-captions-display-mode': 'plain',
        '#select-captions-shape-style': 'rounded',
        '#range-captions-graphics-horizontal-position': '50',
        '#range-captions-graphics-vertical-position': '68',
        '#select-captions-arabic-font': 'Cairo',
        '#select-captions-english-font': 'Montserrat',
        '#select-captions-graphics-font-family': 'Montserrat',
        '#range-captions-graphics-font-size': '64',
        '#range-captions-graphics-font-weight': '800',
        '#checkbox-captions-text-style-italic': false,
        '#caption-text-style-underline': false,
        '#range-captions-graphics-font-letter-spacing': '0',
        '#range-captions-graphics-font-word-spacing': '0',
        '#range-captions-graphics-font-line-spacing': '0',
        '#captions-graphics-font-fill-type': 'solid',
        'colour_captions_graphics_font_colour': '#FFFFFF',
        'colour_captions_graphics_font_gradient_colour_1': '#FFFFFF',
        'colour_captions_graphics_font_gradient_colour_2': '#FD7D00',
        '#range-captions-graphics-font-gradient-angle': '0',
        '#input-captions-normal-box-colour': '#0E6640',
        '#input-captions-normal-font-colour': '#FFFFFF',
        '#input-captions-keyword-box-colour': '#FD7D00',
        '#input-captions-keyword-font-colour': '#FFFFFF',
        '#radio-captions-keyword-orange': false,
        '#radio-captions-keyword-green': true,
        '#checkbox-captions-graphics-emphasize': false,
        '#edit-transcript-emphasize-words': false,
        '#checkbox-captions-graphics-outline': false,
        '#range-captions-graphics-outline-width': '4',
        'colour_captions_graphics_outline_colour': '#000000',
        '#ah-cs-outline-color': '#000000',
        '#checkbox-captions-graphics-box': false,
        '#range-captions-graphics-box-size': '20',
        '#range-captions-graphics-box-size-y': '14',
        '#range-captions-graphics-box-position-y-offset': '0',
        '#range-captions-graphics-box-corner-radius': '16',
        '#range-captions-graphics-box-opacity': '95',
        '#captions-graphics-box-fill-type': 'solid',
        'colour_captions_graphics_box_colour': '#0E6640',
        'colour_captions_graphics_box_gradient_colour_1': '#0E6640',
        'colour_captions_graphics_box_gradient_colour_2': '#053320',
        '#range-captions-graphics-box-gradient-angle': '90',
        '#checkbox-captions-graphics-shadow': false,
        '#range-captions-graphics-shadow-opacity': '80',
        '#range-captions-graphics-shadow-offset': '4',
        '#range-captions-graphics-shadow-blur': '10',
        '#range-captions-graphics-shadow-spread': '0',
        '#range-captions-graphics-shadow-direction': '135',
        'colour_captions_graphics_shadow_colour': '#000000',
        '#ah-cs-shadow-color': '#000000',
        '#checkbox-captions-graphics-wiggle': false,
        '#range-captions-graphics-wiggle-frequency': '4',
        '#range-captions-graphics-wiggle-amplitude': '8',
        '#checkbox-captions-graphics-tilt': false,
        '#range-captions-graphics-tilt': '0',
        '#checkbox-captions-graphics-animation': false,
        '#checkbox-captions-graphics-animation-pop': false,
        '#checkbox-captions-graphics-animation-reveal': false,
        '#range-captions-graphics-animation-reveal-initial-opacity': '30',
        '#checkbox-captions-graphics-animation-reveal-show-outline': false,
        '#range-captions-graphics-animation-reveal-outline-width': '5',
        '#checkbox-captions-graphics-animation-reveal-fade': false,
        '#checkbox-captions-graphics-animation-grow': false,
        '#checkbox-captions-graphics-animation-bold': false,
        '#checkbox-captions-graphics-animation-highlight': false,
        'colour_captions_graphics_animation_highlight_colour_1': '#FFD600',
        '#checkbox-captions-graphics-animation-glow': false,
        'colour_captions_graphics_animation_glow_colour': '#00E5FF',
        '#checkbox-captions-graphics-animation-stroke-highlight': false,
        'colour_captions_graphics_animation_stroke_highlight_colour': '#000000',
        '#checkbox-captions-graphics-animation-underline': false,
        'colour_captions_graphics_animation_underline_colour': '#FD7D00',
        '#range-captions-graphics-animation-underline-thickness': '4',
        '#range-captions-graphics-animation-underline-offset': '0',
        '#checkbox-captions-graphics-animation-box': false,
        '#checkbox-captions-graphics-animation-box-pop': false,
        'colour_captions_graphics_animation_box_colour': '#8B5CF6',
        '#range-captions-graphics-animation-box-size': '16',
        '#range-captions-graphics-animation-box-size-y': '30',
        '#range-captions-graphics-animation-box-position-y-offset': '0',
        '#range-captions-graphics-animation-box-corner-radius': '14',
        '#range-captions-graphics-animation-box-opacity': '95',
        '#checkbox-captions-animation-blur': false,
        '#checkbox-captions-graphics-animation-fade-with-audio': false,
        '#checkbox-captions-graphics-animation-fade-in': false,
        '#checkbox-captions-graphics-animation-fade-out': false,
        '#checkbox-captions-keyword-glow': false,
        '#ah-cs-text-motion': 'elastic-3d-pop',
        '#ah-cs-keyword-motion': 'steady',
        '#checkbox-captions-graphics-multiline': false,
        '#checkbox-captions-graphics-line-breaks': true,
        '#range-captions-graphics-max-words-per-line': '3',
        '#range-captions-graphics-max-characters-per-line': '30'
    };

    var DEFAULT_PRESETS = [
        {
            name: 'anyheroespro Smart Box 👑 (Golden Standard)',
            settings: {
                '#select-captions-display-mode': 'karaoke-box',
                '#select-captions-shape-style': '3d-glassy',
                '#range-captions-graphics-horizontal-position': '50',
                '#range-captions-graphics-vertical-position': '66',
                '#select-captions-graphics-font-family': 'Montserrat',
                '#range-captions-graphics-font-size': '64',
                '#range-captions-graphics-font-weight': '800',
                '#checkbox-captions-graphics-box': false,
                '#range-captions-graphics-box-size': '25',
                '#range-captions-graphics-box-size-y': '14',
                '#range-captions-graphics-box-corner-radius': '16',
                '#range-captions-graphics-box-opacity': '95',
                '#input-captions-normal-box-colour': '#0E6640',
                '#input-captions-normal-font-colour': '#FFFFFF',
                '#input-captions-keyword-box-colour': '#FD7D00',
                '#input-captions-keyword-font-colour': '#FFFFFF',
                'colour_captions_graphics_box_colour': '#0E6640',
                'colour_captions_graphics_font_colour': '#FFFFFF',
                '#radio-captions-keyword-orange': true,
                '#checkbox-captions-graphics-outline': true,
                '#range-captions-graphics-outline-width': '4',
                'colour_captions_graphics_outline_colour': '#000000',
                '#checkbox-captions-graphics-shadow': true,
                '#range-captions-graphics-shadow-opacity': '80',
                '#range-captions-graphics-shadow-blur': '10',
                '#range-captions-graphics-max-words-per-line': '3',
                '#range-captions-graphics-max-characters-per-line': '30',
                '#checkbox-captions-graphics-line-breaks': true,
                '#checkbox-captions-graphics-animation': true,
                '#checkbox-captions-graphics-animation-pop': true,
                '#checkbox-captions-graphics-animation-box-pop': true,
                '#checkbox-captions-keyword-glow': true,
                '#ah-cs-text-motion': 'elastic-3d-pop',
                '#ah-cs-keyword-motion': 'volumetric-shimmer'
            }
        },
        {
            name: 'anyheroespro Royal Sapphire 💎 (Website Brand)',
            settings: {
                '#select-captions-display-mode': 'karaoke-box',
                '#select-captions-shape-style': '3d-glassy',
                '#range-captions-graphics-horizontal-position': '50',
                '#range-captions-graphics-vertical-position': '68',
                '#select-captions-graphics-font-family': 'Montserrat',
                '#range-captions-graphics-font-size': '64',
                '#range-captions-graphics-font-weight': '800',
                '#checkbox-captions-graphics-box': false,
                '#range-captions-graphics-box-size': '25',
                '#range-captions-graphics-box-size-y': '14',
                '#range-captions-graphics-box-corner-radius': '16',
                '#range-captions-graphics-box-opacity': '95',
                '#input-captions-normal-box-colour': '#1D49C6',
                '#input-captions-normal-font-colour': '#FFFFFF',
                '#input-captions-keyword-box-colour': '#D97706',
                '#input-captions-keyword-font-colour': '#FFFFFF',
                'colour_captions_graphics_box_colour': '#1D49C6',
                'colour_captions_graphics_font_colour': '#FFFFFF',
                '#radio-captions-keyword-orange': true,
                '#checkbox-captions-graphics-outline': true,
                '#range-captions-graphics-outline-width': '4',
                'colour_captions_graphics_outline_colour': '#000000',
                '#checkbox-captions-graphics-shadow': true,
                '#range-captions-graphics-shadow-opacity': '80',
                '#range-captions-graphics-shadow-blur': '10',
                '#range-captions-graphics-max-words-per-line': '3',
                '#range-captions-graphics-max-characters-per-line': '30',
                '#checkbox-captions-graphics-line-breaks': true,
                '#checkbox-captions-graphics-animation': true,
                '#checkbox-captions-graphics-animation-pop': true,
                '#checkbox-captions-graphics-animation-box-pop': true,
                '#checkbox-captions-keyword-glow': true,
                '#ah-cs-text-motion': 'sapphire-glide',
                '#ah-cs-keyword-motion': 'volumetric-shimmer'
            }
        },
        {
            name: 'anyheroespro Bronze Prestige 🏅',
            settings: {
                '#select-captions-display-mode': 'karaoke-box',
                '#select-captions-shape-style': '3d-glassy',
                '#range-captions-graphics-horizontal-position': '50',
                '#range-captions-graphics-vertical-position': '68',
                '#select-captions-graphics-font-family': 'Montserrat',
                '#range-captions-graphics-font-size': '66',
                '#range-captions-graphics-font-weight': '800',
                '#checkbox-captions-graphics-box': false,
                '#range-captions-graphics-box-size': '24',
                '#range-captions-graphics-box-size-y': '14',
                '#range-captions-graphics-box-corner-radius': '18',
                '#range-captions-graphics-box-opacity': '95',
                '#input-captions-normal-box-colour': '#171F30',
                '#input-captions-normal-font-colour': '#FFFFFF',
                '#input-captions-keyword-box-colour': '#B45309',
                '#input-captions-keyword-font-colour': '#FFFFFF',
                'colour_captions_graphics_box_colour': '#171F30',
                'colour_captions_graphics_font_colour': '#FFFFFF',
                '#radio-captions-keyword-orange': true,
                '#checkbox-captions-graphics-outline': true,
                '#range-captions-graphics-outline-width': '4',
                'colour_captions_graphics_outline_colour': '#000000',
                '#checkbox-captions-graphics-shadow': true,
                '#range-captions-graphics-shadow-opacity': '85',
                '#range-captions-graphics-shadow-blur': '12',
                '#range-captions-graphics-max-words-per-line': '3',
                '#range-captions-graphics-max-characters-per-line': '30',
                '#checkbox-captions-graphics-line-breaks': true,
                '#checkbox-captions-graphics-animation': true,
                '#checkbox-captions-graphics-animation-pop': true,
                '#checkbox-captions-graphics-animation-box-pop': true,
                '#checkbox-captions-keyword-glow': true,
                '#ah-cs-text-motion': 'elastic-3d-pop',
                '#ah-cs-keyword-motion': 'golden-sweep'
            }
        },
        {
            name: 'anyheroespro Ruby Cinema 🎬',
            settings: {
                '#select-captions-display-mode': 'karaoke-box',
                '#select-captions-shape-style': '3d-glassy',
                '#range-captions-graphics-horizontal-position': '50',
                '#range-captions-graphics-vertical-position': '70',
                '#select-captions-graphics-font-family': 'Montserrat',
                '#range-captions-graphics-font-size': '66',
                '#range-captions-graphics-font-weight': '900',
                '#checkbox-captions-graphics-box': false,
                '#range-captions-graphics-box-size': '25',
                '#range-captions-graphics-box-size-y': '14',
                '#range-captions-graphics-box-corner-radius': '15',
                '#range-captions-graphics-box-opacity': '95',
                '#input-captions-normal-box-colour': '#141A26',
                '#input-captions-normal-font-colour': '#FFFFFF',
                '#input-captions-keyword-box-colour': '#FA263E',
                '#input-captions-keyword-font-colour': '#FFFFFF',
                'colour_captions_graphics_box_colour': '#141A26',
                'colour_captions_graphics_font_colour': '#FFFFFF',
                '#radio-captions-keyword-orange': true,
                '#checkbox-captions-graphics-outline': true,
                '#range-captions-graphics-outline-width': '4',
                'colour_captions_graphics_outline_colour': '#000000',
                '#checkbox-captions-graphics-shadow': true,
                '#range-captions-graphics-shadow-opacity': '85',
                '#range-captions-graphics-shadow-blur': '12',
                '#range-captions-graphics-max-words-per-line': '3',
                '#range-captions-graphics-max-characters-per-line': '30',
                '#checkbox-captions-graphics-line-breaks': true,
                '#checkbox-captions-graphics-animation': true,
                '#checkbox-captions-graphics-animation-pop': true,
                '#checkbox-captions-graphics-animation-box-pop': true,
                '#checkbox-captions-keyword-glow': true,
                '#ah-cs-text-motion': 'magnetic-slam',
                '#ah-cs-keyword-motion': 'heartbeat-punch'
            }
        },
        {
            name: 'anyheroespro Midnight Ice ❄️',
            settings: {
                '#select-captions-display-mode': 'karaoke-box',
                '#select-captions-shape-style': '3d-glassy',
                '#range-captions-graphics-horizontal-position': '50',
                '#range-captions-graphics-vertical-position': '68',
                '#select-captions-graphics-font-family': 'Montserrat',
                '#range-captions-graphics-font-size': '64',
                '#range-captions-graphics-font-weight': '800',
                '#checkbox-captions-graphics-box': false,
                '#range-captions-graphics-box-size': '24',
                '#range-captions-graphics-box-size-y': '14',
                '#range-captions-graphics-box-corner-radius': '16',
                '#range-captions-graphics-box-opacity': '95',
                '#input-captions-normal-box-colour': '#0F172A',
                '#input-captions-normal-font-colour': '#FFFFFF',
                '#input-captions-keyword-box-colour': '#0284C7',
                '#input-captions-keyword-font-colour': '#FFFFFF',
                'colour_captions_graphics_box_colour': '#0F172A',
                'colour_captions_graphics_font_colour': '#FFFFFF',
                '#radio-captions-keyword-orange': true,
                '#checkbox-captions-graphics-outline': true,
                '#range-captions-graphics-outline-width': '4',
                'colour_captions_graphics_outline_colour': '#000000',
                '#checkbox-captions-graphics-shadow': true,
                '#range-captions-graphics-shadow-opacity': '80',
                '#range-captions-graphics-shadow-blur': '10',
                '#range-captions-graphics-max-words-per-line': '3',
                '#range-captions-graphics-max-characters-per-line': '30',
                '#checkbox-captions-graphics-line-breaks': true,
                '#checkbox-captions-graphics-animation': true,
                '#checkbox-captions-graphics-animation-pop': true,
                '#checkbox-captions-graphics-animation-box-pop': true,
                '#checkbox-captions-keyword-glow': true,
                '#ah-cs-text-motion': 'kinetic-whip',
                '#ah-cs-keyword-motion': 'neon-pulse'
            }
        },
        {
            name: 'Hormozi',
            settings: {
                '#select-captions-display-mode': 'plain',
                '#select-captions-shape-style': 'rounded',
                '#range-captions-graphics-horizontal-position': '50',
                '#range-captions-graphics-vertical-position': '66',
                '#select-captions-graphics-font-family': 'Montserrat',
                '#range-captions-graphics-font-size': '78',
                '#range-captions-graphics-font-weight': '800',
                '#checkbox-captions-graphics-outline': true,
                '#range-captions-graphics-outline-width': '6',
                'colour_captions_graphics_outline_colour': '#000000',
                'colour_captions_graphics_font_colour': '#FFFFFF',
                '#input-captions-normal-font-colour': '#FFFFFF',
                '#input-captions-keyword-font-colour': '#FFD600',
                '#radio-captions-keyword-green': true,
                '#checkbox-captions-graphics-box': false,
                '#checkbox-captions-graphics-shadow': true,
                '#range-captions-graphics-shadow-opacity': '100',
                '#range-captions-graphics-shadow-offset': '4',
                '#range-captions-graphics-shadow-blur': '12',
                '#range-captions-graphics-shadow-spread': '6',
                '#range-captions-graphics-shadow-direction': '135',
                'colour_captions_graphics_shadow_colour': '#000000',
                '#checkbox-captions-graphics-animation': true,
                '#checkbox-captions-graphics-animation-pop': true,
                '#checkbox-captions-graphics-animation-highlight': true,
                'colour_captions_graphics_animation_highlight_colour_1': '#FFD600',
                '#checkbox-captions-keyword-glow': false,
                '#ah-cs-text-motion': 'elastic-3d-pop',
                '#ah-cs-keyword-motion': 'steady',
                '#range-captions-graphics-max-words-per-line': '3',
                '#range-captions-graphics-max-characters-per-line': '25',
                '#checkbox-captions-graphics-line-breaks': true
            }
        },
        {
            name: 'Reveal on black',
            settings: {
                '#select-captions-display-mode': 'plain',
                '#select-captions-shape-style': 'rounded',
                '#range-captions-graphics-horizontal-position': '50',
                '#range-captions-graphics-vertical-position': '72',
                '#select-captions-graphics-font-family': 'Montserrat',
                '#range-captions-graphics-font-size': '64',
                '#range-captions-graphics-font-weight': '700',
                '#checkbox-captions-graphics-outline': false,
                'colour_captions_graphics_font_colour': '#FFFFFF',
                '#input-captions-normal-font-colour': '#FFFFFF',
                '#input-captions-keyword-font-colour': '#FFFFFF',
                '#checkbox-captions-graphics-box': true,
                '#range-captions-graphics-box-size': '20',
                '#range-captions-graphics-box-size-y': '12',
                '#range-captions-graphics-box-corner-radius': '14',
                '#range-captions-graphics-box-opacity': '90',
                'colour_captions_graphics_box_colour': '#000000',
                '#input-captions-normal-box-colour': '#000000',
                '#input-captions-keyword-box-colour': '#000000',
                '#radio-captions-keyword-green': true,
                '#checkbox-captions-graphics-shadow': false,
                '#checkbox-captions-graphics-animation': true,
                '#checkbox-captions-graphics-animation-reveal': true,
                '#range-captions-graphics-animation-reveal-initial-opacity': '30',
                '#checkbox-captions-graphics-animation-reveal-fade': true,
                '#checkbox-captions-keyword-glow': false,
                '#ah-cs-text-motion': 'broadcast-fade',
                '#ah-cs-keyword-motion': 'steady',
                '#range-captions-graphics-max-words-per-line': '4',
                '#range-captions-graphics-max-characters-per-line': '30',
                '#checkbox-captions-graphics-line-breaks': true
            }
        },
        {
            name: 'Outline',
            settings: {
                '#select-captions-display-mode': 'plain',
                '#select-captions-shape-style': 'rounded',
                '#range-captions-graphics-horizontal-position': '50',
                '#range-captions-graphics-vertical-position': '68',
                '#select-captions-graphics-font-family': 'Montserrat',
                '#range-captions-graphics-font-size': '82',
                '#range-captions-graphics-font-weight': '900',
                '#checkbox-captions-graphics-outline': true,
                '#range-captions-graphics-outline-width': '8',
                'colour_captions_graphics_outline_colour': '#000000',
                'colour_captions_graphics_font_colour': '#00E5FF',
                '#input-captions-normal-font-colour': '#00E5FF',
                '#input-captions-keyword-font-colour': '#00E5FF',
                '#radio-captions-keyword-green': true,
                '#checkbox-captions-graphics-box': false,
                '#checkbox-captions-graphics-shadow': true,
                '#range-captions-graphics-shadow-opacity': '80',
                '#range-captions-graphics-shadow-blur': '10',
                '#checkbox-captions-graphics-animation': true,
                '#checkbox-captions-graphics-animation-pop': true,
                '#checkbox-captions-keyword-glow': false,
                '#ah-cs-text-motion': 'elastic-3d-pop',
                '#ah-cs-keyword-motion': 'steady',
                '#range-captions-graphics-max-words-per-line': '2',
                '#range-captions-graphics-max-characters-per-line': '18',
                '#checkbox-captions-graphics-line-breaks': true
            }
        },
        {
            name: 'Box follow',
            settings: {
                '#select-captions-display-mode': 'karaoke-box',
                '#select-captions-shape-style': 'rounded',
                '#range-captions-graphics-horizontal-position': '50',
                '#range-captions-graphics-vertical-position': '70',
                '#select-captions-graphics-font-family': 'Montserrat',
                '#range-captions-graphics-font-size': '70',
                '#range-captions-graphics-font-weight': '800',
                '#checkbox-captions-graphics-outline': false,
                'colour_captions_graphics_font_colour': '#FFFFFF',
                '#input-captions-normal-font-colour': '#FFFFFF',
                '#input-captions-keyword-font-colour': '#FFFFFF',
                '#input-captions-normal-box-colour': '#8B5CF6',
                '#input-captions-keyword-box-colour': '#8B5CF6',
                '#radio-captions-keyword-green': true,
                '#checkbox-captions-graphics-box': false,
                '#checkbox-captions-graphics-shadow': true,
                '#range-captions-graphics-shadow-opacity': '70',
                '#range-captions-graphics-shadow-blur': '8',
                '#checkbox-captions-graphics-animation': true,
                '#checkbox-captions-graphics-animation-box': true,
                'colour_captions_graphics_animation_box_colour': '#8B5CF6',
                '#range-captions-graphics-animation-box-size': '16',
                '#range-captions-graphics-animation-box-corner-radius': '10',
                '#range-captions-graphics-animation-box-opacity': '95',
                '#checkbox-captions-keyword-glow': false,
                '#ah-cs-text-motion': 'sapphire-glide',
                '#ah-cs-keyword-motion': 'steady',
                '#range-captions-graphics-max-words-per-line': '3',
                '#range-captions-graphics-max-characters-per-line': '24',
                '#checkbox-captions-graphics-line-breaks': true
            }
        },
        {
            name: 'Small text',
            settings: {
                '#select-captions-display-mode': 'plain',
                '#select-captions-shape-style': 'rounded',
                '#range-captions-graphics-horizontal-position': '50',
                '#range-captions-graphics-vertical-position': '82',
                '#select-captions-graphics-font-family': 'Inter',
                '#range-captions-graphics-font-size': '42',
                '#range-captions-graphics-font-weight': '600',
                '#checkbox-captions-graphics-outline': true,
                '#range-captions-graphics-outline-width': '3',
                'colour_captions_graphics_outline_colour': '#000000',
                'colour_captions_graphics_font_colour': '#FFFFFF',
                '#input-captions-normal-font-colour': '#FFFFFF',
                '#input-captions-keyword-font-colour': '#FFFFFF',
                '#checkbox-captions-graphics-box': true,
                '#range-captions-graphics-box-size': '16',
                '#range-captions-graphics-box-size-y': '8',
                '#range-captions-graphics-box-corner-radius': '8',
                '#range-captions-graphics-box-opacity': '75',
                'colour_captions_graphics_box_colour': '#111827',
                '#input-captions-normal-box-colour': '#111827',
                '#input-captions-keyword-box-colour': '#111827',
                '#radio-captions-keyword-green': true,
                '#checkbox-captions-graphics-shadow': false,
                '#checkbox-captions-graphics-animation': false,
                '#checkbox-captions-keyword-glow': false,
                '#ah-cs-text-motion': 'none',
                '#ah-cs-keyword-motion': 'steady',
                '#range-captions-graphics-max-words-per-line': '6',
                '#range-captions-graphics-max-characters-per-line': '45',
                '#checkbox-captions-graphics-line-breaks': true
            }
        },
        {
            name: 'One word',
            settings: {
                '#select-captions-display-mode': 'word-by-word',
                '#select-captions-shape-style': 'rounded',
                '#range-captions-graphics-horizontal-position': '50',
                '#range-captions-graphics-vertical-position': '60',
                '#select-captions-graphics-font-family': 'Montserrat',
                '#range-captions-graphics-font-size': '96',
                '#range-captions-graphics-font-weight': '900',
                '#checkbox-captions-graphics-outline': true,
                '#range-captions-graphics-outline-width': '7',
                'colour_captions_graphics_outline_colour': '#000000',
                'colour_captions_graphics_font_colour': '#FFB800',
                '#input-captions-normal-font-colour': '#FFB800',
                '#input-captions-keyword-font-colour': '#FFB800',
                '#radio-captions-keyword-green': true,
                '#checkbox-captions-graphics-box': false,
                '#checkbox-captions-graphics-shadow': true,
                '#range-captions-graphics-shadow-opacity': '90',
                '#range-captions-graphics-shadow-blur': '16',
                '#checkbox-captions-graphics-animation': true,
                '#checkbox-captions-graphics-animation-pop': true,
                '#checkbox-captions-keyword-glow': false,
                '#ah-cs-text-motion': 'magnetic-slam',
                '#ah-cs-keyword-motion': 'steady',
                '#range-captions-graphics-max-words-per-line': '1',
                '#range-captions-graphics-max-characters-per-line': '18',
                '#checkbox-captions-graphics-line-breaks': true
            }
        }
    ];

    window.caption_presets = [...DEFAULT_PRESETS];

    // ── 2. Canvas Rounded Rectangle & 3D Glassy Shape Utilities ──
    function roundedRect(ctx, x, y, width, height, radius, fill, stroke) {
        if (width < 2 * radius) radius = width / 2;
        if (height < 2 * radius) radius = height / 2;
        ctx.beginPath();
        ctx.moveTo(x + radius, y);
        ctx.arcTo(x + width, y, x + width, y + height, radius);
        ctx.arcTo(x + width, y + height, x, y + height, radius);
        ctx.arcTo(x, y + height, x, y, radius);
        ctx.arcTo(x, y, x + width, y, radius);
        ctx.closePath();
        if (fill) ctx.fill();
        if (stroke) ctx.stroke();
    }

    /**
     * Renders a cinema-grade 3D Glassy rounded shape with volumetric lighting,
     * specular glass dome sheen, 3D beveled rim, and cinematic shimmer sweep.
     */
    function hexToRgbTuple(hex, fallback) {
        var clean = String(hex || fallback || '#0E6640').replace('#', '').trim();
        if (clean.length === 3) clean = clean[0] + clean[0] + clean[1] + clean[1] + clean[2] + clean[2];
        var r = parseInt(clean.substring(0, 2), 16);
        var g = parseInt(clean.substring(2, 4), 16);
        var b = parseInt(clean.substring(4, 6), 16);
        if (isNaN(r) || isNaN(g) || isNaN(b)) return [14, 102, 64];
        return [r, g, b];
    }

    function shadeRgb(rgb, factor) {
        return 'rgb(' +
            Math.max(0, Math.min(255, Math.round(rgb[0] * factor))) + ',' +
            Math.max(0, Math.min(255, Math.round(rgb[1] * factor))) + ',' +
            Math.max(0, Math.min(255, Math.round(rgb[2] * factor))) + ')';
    }

    function liftRgb(rgb, mix) {
        return 'rgb(' +
            Math.max(0, Math.min(255, Math.round(rgb[0] + (255 - rgb[0]) * mix))) + ',' +
            Math.max(0, Math.min(255, Math.round(rgb[1] + (255 - rgb[1]) * mix))) + ',' +
            Math.max(0, Math.min(255, Math.round(rgb[2] + (255 - rgb[2]) * mix))) + ')';
    }

    function draw3DGlassyBox(ctx, x, y, width, height, radius, isKeyword, options) {
        options = options || {};
        var glowEnabled = options.glowEnabled !== undefined ? !!options.glowEnabled : true;
        var isAnimated = options.isAnimated !== undefined ? !!options.isAnimated : (isKeyword && glowEnabled);
        var sweepProgress = options.sweepProgress !== undefined ? options.sweepProgress : 0.5;
        var glowPulse = options.glowPulse !== undefined ? Math.max(0, Math.min(1, options.glowPulse)) : 0.65;
        var customColor = (!isKeyword && options.baseColor) ? options.baseColor : '';
        var kwHex = String(options.keywordColor || '#FD7D00').trim();
        var isCustomKw = isKeyword && kwHex.toUpperCase() !== '#FD7D00';
        var kwRgb = isCustomKw ? hexToRgbTuple(kwHex, '#FD7D00') : [253, 125, 0];

        if (radius === undefined || radius <= 0) {
            radius = Math.min(height / 2, 28);
        }
        radius = Math.min(radius, height / 2, width / 2);

        ctx.save();

        // 1. Ambient Volumetric Glow & Drop Shadow (Double halo for keywords)
        if (isKeyword && glowEnabled) {
            ctx.save();
            ctx.shadowColor = 'rgba(' + kwRgb[0] + ', ' + kwRgb[1] + ', ' + kwRgb[2] + ', ' + (0.42 + glowPulse * 0.30).toFixed(2) + ')';
            ctx.shadowBlur = 24 + glowPulse * 20;
            ctx.shadowOffsetY = 0;
            ctx.shadowOffsetX = 0;
            ctx.fillStyle = 'rgba(' + kwRgb[0] + ', ' + kwRgb[1] + ', ' + kwRgb[2] + ', 0.38)';
            roundedRect(ctx, x - 2, y - 2, width + 4, height + 4, radius + 2, true, false);
            ctx.restore();
        }
        ctx.save();
        if (isKeyword) {
            ctx.shadowColor = glowEnabled
                ? ('rgba(' + kwRgb[0] + ', ' + kwRgb[1] + ', ' + kwRgb[2] + ', ' + (0.62 + glowPulse * 0.25).toFixed(2) + ')')
                : ('rgba(' + kwRgb[0] + ', ' + kwRgb[1] + ', ' + kwRgb[2] + ', 0.40)');
            ctx.shadowBlur = glowEnabled ? (22 + glowPulse * 14) : 12;
            ctx.shadowOffsetY = 5;
            ctx.shadowOffsetX = 0;
        } else if (customColor) {
            var cRgb = hexToRgbTuple(customColor, '#0E6640');
            ctx.shadowColor = 'rgba(' + cRgb[0] + ',' + cRgb[1] + ',' + cRgb[2] + ',' + (options.isHighlightedOverlay ? '0.68' : '0.48') + ')';
            ctx.shadowBlur = options.isHighlightedOverlay ? 22 : 16;
            ctx.shadowOffsetY = 5;
            ctx.shadowOffsetX = 0;
        } else {
            ctx.shadowColor = 'rgba(14, 102, 64, 0.50)';
            ctx.shadowBlur = 18;
            ctx.shadowOffsetY = 5;
            ctx.shadowOffsetX = 0;
        }
        roundedRect(ctx, x, y, width, height, radius, true, false);
        ctx.restore();

        // 2. Base 3D Volumetric Body (Exact True-Color Symmetric Shading — zero washed-out glare)
        ctx.save();
        var bodyGrad = ctx.createLinearGradient(x, y, x, y + height);
        if (isKeyword && !isCustomKw) {
            bodyGrad.addColorStop(0.00, '#ff9824');
            bodyGrad.addColorStop(0.22, '#fe8608');
            bodyGrad.addColorStop(0.55, '#FD7D00');
            bodyGrad.addColorStop(0.86, '#d95800');
            bodyGrad.addColorStop(1.00, '#8f3300');
        } else if (isKeyword && isCustomKw) {
            bodyGrad.addColorStop(0.00, liftRgb(kwRgb, 0.18));
            bodyGrad.addColorStop(0.22, liftRgb(kwRgb, 0.07));
            bodyGrad.addColorStop(0.55, kwHex);
            bodyGrad.addColorStop(0.86, shadeRgb(kwRgb, 0.78));
            bodyGrad.addColorStop(1.00, shadeRgb(kwRgb, 0.48));
        } else if (customColor && String(customColor).trim().toUpperCase() !== '#0E6640') {
            var baseRgb = hexToRgbTuple(customColor, '#0E6640');
            bodyGrad.addColorStop(0.00, liftRgb(baseRgb, 0.16));
            bodyGrad.addColorStop(0.22, liftRgb(baseRgb, 0.06));
            bodyGrad.addColorStop(0.55, customColor);
            bodyGrad.addColorStop(0.86, shadeRgb(baseRgb, 0.78));
            bodyGrad.addColorStop(1.00, shadeRgb(baseRgb, 0.50));
        } else {
            bodyGrad.addColorStop(0.00, '#168755');
            bodyGrad.addColorStop(0.22, '#117549');
            bodyGrad.addColorStop(0.55, '#0E6640');
            bodyGrad.addColorStop(0.86, '#094d30');
            bodyGrad.addColorStop(1.00, '#042b1a');
        }
        ctx.fillStyle = bodyGrad;
        roundedRect(ctx, x, y, width, height, radius, true, false);
        ctx.restore();

        // 3. Subtle Balanced 3D Top Rim Gloss (Preserves 100% True Chosen Color Fidelity)
        ctx.save();
        var sheenH = Math.round(height * 0.36);
        var sheenR = Math.max(4, radius - 2);
        roundedRect(ctx, x + 1.5, y + 1.5, width - 3, sheenH, sheenR, false, false);
        ctx.clip();
        var sheenGrad = ctx.createLinearGradient(x, y + 1.5, x, y + 1.5 + sheenH);
        sheenGrad.addColorStop(0.00, 'rgba(255, 255, 255, 0.28)');
        sheenGrad.addColorStop(0.42, 'rgba(255, 255, 255, 0.10)');
        sheenGrad.addColorStop(1.00, 'rgba(255, 255, 255, 0.00)');
        ctx.fillStyle = sheenGrad;
        ctx.fillRect(x + 1.5, y + 1.5, width - 3, sheenH);
        ctx.restore();

        // 4. Symmetric 3D Beveled Rim Border
        ctx.save();
        roundedRect(ctx, x + 0.75, y + 0.75, width - 1.5, height - 1.5, radius, false, false);
        var rimGrad = ctx.createLinearGradient(x, y, x, y + height);
        rimGrad.addColorStop(0.00, (isKeyword && glowEnabled) ? ('rgba(255, 236, 190, ' + (0.58 + glowPulse * 0.18).toFixed(2) + ')') : 'rgba(255, 255, 255, 0.42)');
        rimGrad.addColorStop(0.40, 'rgba(255, 255, 255, 0.14)');
        rimGrad.addColorStop(0.75, 'rgba(0, 0, 0, 0.22)');
        rimGrad.addColorStop(1.00, 'rgba(0, 0, 0, 0.50)');
        ctx.strokeStyle = rimGrad;
        ctx.lineWidth = 1.4;
        ctx.stroke();
        ctx.restore();

        // 5. Cinematic Light Sweep / Shimmer Streak (For Keywords & Animated Shapes)
        if ((isKeyword && glowEnabled) || isAnimated) {
            ctx.save();
            roundedRect(ctx, x, y, width, height, radius, false, false);
            ctx.clip();

            var streakW = Math.max(60, Math.round(width * 0.38));
            var streakCenterX = x + (width + streakW * 2) * sweepProgress - streakW;

            var streakGrad = ctx.createLinearGradient(streakCenterX - streakW / 2, y, streakCenterX + streakW / 2, y + height);
            streakGrad.addColorStop(0.00, 'rgba(255, 255, 255, 0.00)');
            streakGrad.addColorStop(0.40, 'rgba(255, 255, 255, 0.14)');
            streakGrad.addColorStop(0.50, (isKeyword && glowEnabled) ? 'rgba(255, 255, 255, 0.72)' : 'rgba(255, 255, 255, 0.35)');
            streakGrad.addColorStop(0.60, 'rgba(255, 255, 255, 0.14)');
            streakGrad.addColorStop(1.00, 'rgba(255, 255, 255, 0.00)');

            ctx.fillStyle = streakGrad;
            ctx.fillRect(x - streakW, y, width + streakW * 2, height);
            ctx.restore();
        }

        ctx.restore();
    }

    // ── Helper: Detect Arabic Characters ──
    function isArabicToken(str) {
        if (!str) return false;
        return /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/.test(str);
    }

    // ── Helper: Detect Latin / English Characters ──
    function hasLatinChars(str) {
        if (!str) return false;
        return /[a-zA-Z]/.test(str);
    }

    // ── Helper: Detect Digits ──
    function hasDigits(str) {
        if (!str) return false;
        return /[0-9٠-٩]/.test(str);
    }

    // ── Helper: Detect Mixed Bilingual / Numeric / Slash Tokens (e.g. "بالـ Protein", "لـ 12", "من 20/9", "20/9") ──
    function isBilingualToken(str) {
        if (!str || typeof str !== 'string') return false;
        if (/[0-9٠-٩]\s*[\/:\-]\s*[0-9٠-٩]/.test(str)) return true;
        return (isArabicToken(str) && hasLatinChars(str)) || (isArabicToken(str) && hasDigits(str)) || (hasLatinChars(str) && hasDigits(str));
    }

    // ── Helper: Decompose Bilingual, Numeric & Slash Tokens into Paragraph-Aware BiDi Sub-Tokens ──
    function decomposeBilingualToken(str, baseDir) {
        if (!str) return [];
        str = String(str).replace(/[\u2066\u2067\u2068\u2069\u200E\u200F\u202A-\u202E]/g, '').trim();
        if (!str) return [];
        var effectiveBaseDir = (baseDir === 'ltr') ? 'ltr' : 'rtl';
        if (!isBilingualToken(str)) {
            var isAr = isArabicToken(str);
            var isPureNum = hasDigits(str) && !hasLatinChars(str) && !isAr;
            var tokDir = isAr ? 'rtl' : (isPureNum ? effectiveBaseDir : 'ltr');
            return [{ text: str, isArabic: isAr, dir: tokDir }];
        }

        var rawTokens = [];
        var regex = /([\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF\u0640]+(?:\s*-\s*(?=[a-zA-Z0-9٠-٩]))?)|([a-zA-Z]+(?:['’\-][a-zA-Z]+)*)|([0-9٠-٩]+(?:[.,][0-9٠-٩]+)?%?)|([\/:])/g;
        var match;
        while ((match = regex.exec(str)) !== null) {
            var txt = match[0].trim();
            if (!txt) continue;
            var kind = match[1] ? 'ar' : (match[2] ? 'en' : (match[3] ? 'num' : 'sep'));
            rawTokens.push({ text: txt, kind: kind });
        }

        if (rawTokens.length === 0) {
            var fallbackAr = isArabicToken(str);
            return [{ text: str, isArabic: fallbackAr, dir: fallbackAr ? 'rtl' : 'ltr' }];
        }

        // Resolve BiDi run direction per sub-token according to paragraph direction (effectiveBaseDir):
        // - Strong Arabic ('ar') -> 'rtl'
        // - Strong English ('en') -> 'ltr'
        // - Numbers ('num') & Separators ('sep' like '/'):
        //   If in an RTL paragraph, numbers and '/' follow RTL visual progression (so "من 20/9" reads من -> 20 -> / -> 9 from right to left)
        //   UNLESS they immediately follow a strong English ('en') token (e.g., "Skin Type 3" or "iPhone 15/16").
        var lastStrongDir = effectiveBaseDir;
        for (var k = 0; k < rawTokens.length; k++) {
            var rt = rawTokens[k];
            if (rt.kind === 'ar') {
                rt.isArabic = true;
                rt.dir = 'rtl';
                lastStrongDir = 'rtl';
            } else if (rt.kind === 'en') {
                rt.isArabic = false;
                rt.dir = 'ltr';
                lastStrongDir = 'ltr';
            } else if (rt.kind === 'num') {
                rt.isArabic = false;
                rt.dir = (effectiveBaseDir === 'rtl' && lastStrongDir !== 'ltr') ? 'rtl' : 'ltr';
            } else {
                // 'sep' ('/' or ':')
                rt.isArabic = false;
                rt.dir = (effectiveBaseDir === 'rtl' && lastStrongDir !== 'ltr') ? 'rtl' : 'ltr';
                rt.tightBefore = true;
                rt.tightAfter = true;
            }
        }

        // Propagate tight join flags to neighbors of '/' or ':' so no spaces are injected around slashes
        for (var j = 0; j < rawTokens.length; j++) {
            if (rawTokens[j].kind === 'sep') {
                if (j > 0) rawTokens[j - 1].tightAfter = true;
                if (j + 1 < rawTokens.length) rawTokens[j + 1].tightBefore = true;
            }
        }

        // Only merge adjacent strong-English ('en') or same-script tokens when neither is a tight-joined slash/number in RTL
        var merged = [];
        for (var i = 0; i < rawTokens.length; i++) {
            var cur = rawTokens[i];
            var prev = merged.length > 0 ? merged[merged.length - 1] : null;
            var canMerge = prev &&
                prev.dir === cur.dir &&
                prev.kind === cur.kind &&
                (cur.kind === 'ar' || cur.kind === 'en') &&
                !prev.tightAfter &&
                !cur.tightBefore;
            if (canMerge) {
                prev.text += ' ' + cur.text;
                prev.tightAfter = cur.tightAfter;
            } else {
                merged.push({
                    text: cur.text,
                    kind: cur.kind,
                    isArabic: cur.isArabic,
                    dir: cur.dir,
                    tightBefore: !!cur.tightBefore,
                    tightAfter: !!cur.tightAfter
                });
            }
        }
        return merged;
    }

    // ── Helper: Resolve Font per Token with Strict Aliases & Fallbacks ──
    function getWordFontFamily(wordText, params) {
        if (!params) return 'Cairo';
        var isAr = isArabicToken(wordText);
        var isNum = hasDigits(wordText) && !hasLatinChars(wordText);
        if (params.language_mode === 'ar' || (params.text_direction === 'rtl' && isNum)) {
            // When Arabic mode is chosen or in RTL text for numbers, prefer Arabic font unless token is purely English/Latin
            if (hasLatinChars(wordText) && !isArabicToken(wordText)) {
                isAr = false;
            } else {
                isAr = true;
            }
        } else if (params.language_mode === 'en') {
            // When English mode is chosen, prefer English font unless token is purely Arabic
            if (isArabicToken(wordText) && !hasLatinChars(wordText)) {
                isAr = true;
            } else {
                isAr = false;
            }
        } else if (isNum) {
            // In auto mode, if text direction is RTL, numbers use Arabic font
            isAr = (params.text_direction !== 'ltr');
        }

        if (isAr) {
            var arFont = params.arabic_font || 'Cairo';
            if (arFont === 'CustomArabicFont') {
                return 'CustomArabicFont", "GE SS Two Bold", "GESSTwoBold-Bold", "AnyheroesproArabicFont", "Cairo';
            }
            return arFont;
        } else {
            var enFont = params.english_font || 'Montserrat';
            if (enFont === 'CustomEnglishFont') {
                return 'CustomEnglishFont", "FoundrySterling-BoldCE", "AnyheroesproEnglishFont", "Montserrat';
            }
            return enFont;
        }
    }

    // ── 3. DOM Parameter Extractor ──
    function getCaptionRenderParams() {
        var params = {};
        try {
            params.horizontal_position = parseFloat($('#range-captions-graphics-horizontal-position').val() || 50) / 100;
            params.vertical_position = parseFloat($('#range-captions-graphics-vertical-position').val() || 66) / 100;

            // Display Mode & BiDi & Dual Fonts
            params.display_mode = $('#select-captions-display-mode').val() || 'karaoke-box';
            params.text_direction = $('#select-captions-text-direction').val() || 'rtl';
            params.language_mode = $('#select-captions-language-mode').val() || 'auto';
            params.arabic_font = $('#select-captions-arabic-font').val() || 'Cairo';
            params.english_font = $('#select-captions-english-font').val() || 'Montserrat';

            params.font_family = $('#select-captions-graphics-font-family').val() || 'Montserrat';
            params.font_size = parseInt($('#range-captions-graphics-font-size').val() || 64, 10);
            params.font_weight = $('#range-captions-graphics-font-weight').val() || '800';

            params.font_style_italic = $('#checkbox-captions-text-style-italic').is(':checked');
            params.font_style_underline = $('#caption-text-style-underline').is(':checked');

            params.font_letter_spacing = parseInt($('#range-captions-graphics-font-letter-spacing').val() || 0, 10);
            params.font_word_spacing = parseInt($('#range-captions-graphics-font-word-spacing').val() || 0, 10);
            params.font_line_spacing = parseInt($('#range-captions-graphics-font-line-spacing').val() || 0, 10);

            // Font Colors
            params.font_fill_type = $('#captions-graphics-font-fill-type').val() || 'solid';
            params.font_colour = window.caption_pickrs.font_colour ? window.caption_pickrs.font_colour.getColor().toHEXA().toString() : '#FFFFFF';
            params.font_gradient_colour_1 = window.caption_pickrs.font_gradient_1 ? window.caption_pickrs.font_gradient_1.getColor().toHEXA().toString() : '#FFFFFF';
            params.font_gradient_colour_2 = window.caption_pickrs.font_gradient_2 ? window.caption_pickrs.font_gradient_2.getColor().toHEXA().toString() : '#FD7D00';
            params.font_gradient_angle = parseInt($('#range-captions-graphics-font-gradient-angle').val() || 0, 10);

            // Outline
            params.outline = $('#checkbox-captions-graphics-outline').is(':checked');
            params.outline_width = parseInt($('#range-captions-graphics-outline-width').val() || 4, 10);
            params.outline_colour = ($('#ah-cs-outline-color').length > 0 && $('#ah-cs-outline-color').val())
                ? $('#ah-cs-outline-color').val()
                : (window.caption_pickrs.outline_colour ? window.caption_pickrs.outline_colour.getColor().toHEXA().toString() : '#000000');

            // Box
            params.box = $('#checkbox-captions-graphics-box').is(':checked');
            params.box_offset = parseInt($('#range-captions-graphics-box-size').val() || 20, 10);
            params.box_offset_y = parseInt($('#range-captions-graphics-box-size-y').val() || params.box_offset, 10);
            params.box_corner_radius = parseInt($('#range-captions-graphics-box-corner-radius').val() || 16, 10);
            params.box_opacity = parseFloat($('#range-captions-graphics-box-opacity').val() || 95) / 100;
            params.box_position_y_offset = parseInt($('#range-captions-graphics-box-position-y-offset').val() || 0, 10);
            params.box_fill_type = $('#captions-graphics-box-fill-type').val() || 'solid';
            params.box_colour = window.caption_pickrs.box_colour ? window.caption_pickrs.box_colour.getColor().toHEXA().toString() : '#0E6640';
            params.box_gradient_colour_1 = window.caption_pickrs.box_gradient_1 ? window.caption_pickrs.box_gradient_1.getColor().toHEXA().toString() : '#0E6640';
            params.box_gradient_colour_2 = window.caption_pickrs.box_gradient_2 ? window.caption_pickrs.box_gradient_2.getColor().toHEXA().toString() : '#053320';
            params.box_gradient_angle = parseInt($('#range-captions-graphics-box-gradient-angle').val() || 0, 10);

            // Shadow
            params.shadow = $('#checkbox-captions-graphics-shadow').is(':checked');
            params.shadow_opacity = parseFloat($('#range-captions-graphics-shadow-opacity').val() || 80) / 100;
            params.shadow_offset = parseInt($('#range-captions-graphics-shadow-offset').val() || 4, 10);
            params.shadow_blur = parseInt($('#range-captions-graphics-shadow-blur').val() || 10, 10);
            params.shadow_spread = parseInt($('#range-captions-graphics-shadow-spread').val() || 0, 10);
            params.shadow_direction = parseInt($('#range-captions-graphics-shadow-direction').val() || 135, 10);
            params.shadow_colour = ($('#ah-cs-shadow-color').length > 0 && $('#ah-cs-shadow-color').val())
                ? $('#ah-cs-shadow-color').val()
                : (window.caption_pickrs.shadow_colour ? window.caption_pickrs.shadow_colour.getColor().toHEXA().toString() : '#000000');

            // Wiggle & Tilt
            params.wiggle = $('#checkbox-captions-graphics-wiggle').is(':checked');
            params.wiggle_frequency = parseFloat($('#range-captions-graphics-wiggle-frequency').val() || 4);
            params.wiggle_amplitude = parseFloat($('#range-captions-graphics-wiggle-amplitude').val() || 8);
            params.tilt = $('#checkbox-captions-graphics-tilt').is(':checked');
            params.tilt_amount = parseFloat($('#range-captions-graphics-tilt').val() || 5);

            // Animation
            params.animation = $('#checkbox-captions-graphics-animation').is(':checked');
            params.animation_pop = $('#checkbox-captions-graphics-animation-pop').is(':checked');
            params.animation_reveal = $('#checkbox-captions-graphics-animation-reveal').is(':checked');
            params.animation_reveal_initial_opacity = parseFloat($('#range-captions-graphics-animation-reveal-initial-opacity').val() || 20) / 100;
            params.animation_reveal_fade = $('#checkbox-captions-graphics-animation-reveal-fade').is(':checked');
            params.animation_grow = $('#checkbox-captions-graphics-animation-grow').is(':checked');
            params.animation_bold = $('#checkbox-captions-graphics-animation-bold').is(':checked');
            params.animation_highlight = $('#checkbox-captions-graphics-animation-highlight').is(':checked');
            params.animation_highlight_colour = window.caption_pickrs.anim_highlight ? window.caption_pickrs.anim_highlight.getColor().toHEXA().toString() : '#FFD600';
            params.animation_box = $('#checkbox-captions-graphics-animation-box').is(':checked');
            params.animation_box_pop = $('#checkbox-captions-graphics-animation-box-pop').is(':checked');
            params.animation_box_colour = window.caption_pickrs.anim_box ? window.caption_pickrs.anim_box.getColor().toHEXA().toString() : '#8B5CF6';
            params.animation_box_size = parseInt($('#range-captions-graphics-animation-box-size').val() || 5, 10);
            params.animation_box_size_y = parseInt($('#range-captions-graphics-animation-box-size-y').val() || 30, 10);
            params.animation_box_position_y_offset = parseInt($('#range-captions-graphics-animation-box-position-y-offset').val() || 0, 10);
            params.animation_box_corner_radius = parseInt($('#range-captions-graphics-animation-box-corner-radius').val() || 30, 10);
            params.animation_box_opacity = parseFloat($('#range-captions-graphics-animation-box-opacity').val() || 100) / 100;
            params.animation_glow = $('#checkbox-captions-graphics-animation-glow').is(':checked');
            params.animation_glow_colour = window.caption_pickrs.anim_glow ? window.caption_pickrs.anim_glow.getColor().toHEXA().toString() : '#00E5FF';
            params.animation_stroke_highlight = $('#checkbox-captions-graphics-animation-stroke-highlight').is(':checked');
            params.animation_stroke_highlight_colour = window.caption_pickrs.anim_stroke_highlight ? window.caption_pickrs.anim_stroke_highlight.getColor().toHEXA().toString() : '#000000';
            params.animation_underline = $('#checkbox-captions-graphics-animation-underline').is(':checked');
            params.animation_underline_colour = window.caption_pickrs.anim_underline ? window.caption_pickrs.anim_underline.getColor().toHEXA().toString() : '#FD7D00';
            params.animation_underline_thickness = parseInt($('#range-captions-graphics-animation-underline-thickness').val() || 4, 10);
            params.animation_blur = $('#checkbox-captions-animation-blur').is(':checked');
            params.animation_fade = $('#checkbox-captions-graphics-animation-fade-with-audio').is(':checked');
            params.animation_fade_in = $('#checkbox-captions-graphics-animation-fade-in').is(':checked');
            params.animation_fade_out = $('#checkbox-captions-graphics-animation-fade-out').is(':checked');

            // Line Breaks & Timing (Default: 3 words per line as requested)
            params.line_breaks = $('#checkbox-captions-graphics-line-breaks').is(':checked');
            params.max_words_per_line = parseInt($('#range-captions-graphics-max-words-per-line').val() || 3, 10);
            params.max_chars_per_line = parseInt($('#range-captions-graphics-max-characters-per-line').val() || 30, 10);

            // Highlight & Keyword Custom Colors (anyheroespro Smart Box)
            params.normal_box_colour = $('#input-captions-normal-box-colour').val() || params.box_colour || '#0E6640';
            params.normal_font_colour = $('#input-captions-normal-font-colour').val() || params.font_colour || '#FFFFFF';
            params.keyword_box_colour = $('#input-captions-keyword-box-colour').val() || '#FD7D00';
            params.keyword_font_colour = $('#input-captions-keyword-font-colour').val() || '#FFFFFF';

            // 2-Option Keyword Display Mode (Requirement 1 & 3)
            var keywordMode = $('input[name="radio-captions-keyword-mode"]:checked').val() || 'orange_keywords';
            params.keyword_highlight_mode = keywordMode;
            params.is_all_green = (keywordMode === 'all_green');

            // 3D Glassy Shape Style & Cinematic Lighting
            params.shape_style = $('#select-captions-shape-style').val() || '3d-glassy';
            params.keyword_glow = $('#checkbox-captions-keyword-glow').length > 0 ? $('#checkbox-captions-keyword-glow').is(':checked') : true;
            params.text_motion = $('#ah-cs-text-motion').val() || 'elastic-3d-pop';
            params.keyword_motion = $('#ah-cs-keyword-motion').val() || 'volumetric-shimmer';

            // Safe Zone Overlay
            params.safe_zone = $('#select-captions-safezone').val() || 'none';

            // Local Offline Profanity & Custom Blocklist / Allowlist Filter
            params.profanity_enabled = $('#checkbox-captions-graphics-profanity').is(':checked');
            params.profanity_mode = $('#select-captions-graphics-profanity-mode').val() || 'standard';
            params.profanity_action = $('#select-captions-graphics-profanity-action').val() || 'stars';
            params.profanity_mute_bleep = $('#select-captions-graphics-profanity-mute-bleep').val() || 'none';
            params.profanity_bleep_sample = $('#select-captions-graphics-profanity-bleep-sample').val() || 'beep';
            params.profanity_blocklist = $('#input-captions-graphics-profanity-blocklist').val() || '';
            params.profanity_allowlist = $('#input-captions-graphics-profanity-allowlist').val() || '';
        } catch (e) {
            console.error('[getCaptionRenderParams Error]', e);
        }
        window.g_caption_render_params = params;
        return params;
    }

    var BUILTIN_STANDARD_BLOCKLIST = [
        'shit', 'fuck', 'fucking', 'bitch', 'bastard', 'asshole', 'dick', 'crap', 'damn', 'wtf',
        'شتيمة', 'شتيمه', 'قذر', 'تافه', 'غبي', 'أحمق', 'احمق', 'حقير', 'سافل', 'منحط', 'زبالة', 'زباله'
    ];

    function maskCaptionWordIfBlocked(rawWord, params) {
        if (!rawWord || typeof rawWord !== 'string') return rawWord;
        params = params || window.g_caption_render_params || {};
        if (!params.profanity_enabled) return rawWord;

        var stripped = rawWord.replace(/<[^>]+>/g, '').replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '').trim().toLowerCase();
        if (!stripped) return rawWord;

        var allowSet = {};
        String(params.profanity_allowlist || '').split(/[,،;\n]+/).forEach(function (item) {
            var k = item.trim().toLowerCase();
            if (k) allowSet[k] = true;
        });
        if (allowSet[stripped]) return rawWord;

        var blockSet = {};
        if ((params.profanity_mode || 'standard') === 'standard') {
            BUILTIN_STANDARD_BLOCKLIST.forEach(function (w) { blockSet[w] = true; });
        }
        String(params.profanity_blocklist || '').split(/[,،;\n]+/).forEach(function (item) {
            var k = item.trim().toLowerCase();
            if (k) blockSet[k] = true;
        });
        if (!blockSet[stripped]) return rawWord;

        var action = params.profanity_action || 'stars';
        var len = Math.max(3, Array.from(stripped).length);
        if (action === 'stars-with-first-letter') {
            var chars = Array.from(stripped);
            return chars[0] + new Array(Math.max(3, chars.length)).join('*');
        }
        if (action === 'random-symbols') {
            var syms = ['§', '#', '%', '!', '@', '&', '*'];
            var masked = '';
            for (var si = 0; si < len; si++) masked += syms[(si + stripped.charCodeAt(0)) % syms.length];
            return masked;
        }
        return new Array(len + 1).join('*');
    }

    // ── Helper: Detect whether a word or phrase is an important keyword ──
    function isImportantKeyword(text, contextText) {
        if (!text || typeof text !== 'string') return false;
        var clean = text.replace(/<[^>]+>/g, '').trim();
        if (!clean) return false;
        if (typeof window !== 'undefined' && typeof window._isGreetingOrReligiousCompound === 'function' && window._isGreetingOrReligiousCompound(clean)) {
            return false;
        }
        if (/^(السلام\s+عليكم|وعليكم\s+السلام|صباح\s+الخير|مساء\s+الخير|أهلاً\s+وسهلاً|اهلا\s+وسهلا|الحمد\s*لله|(?:إن|ان)\s*شاء\s*الله|ما\s*شاء\s*الله|بسم\s+الله|شكراً|شكرا)/i.test(clean)) {
            return false;
        }

        // 1. If global/gemini _isImportantTerm exists, check it first
        if (typeof _isImportantTerm === 'function' && _isImportantTerm(clean)) {
            return true;
        }
        if (typeof window !== 'undefined' && typeof window._isImportantTerm === 'function' && window._isImportantTerm(clean)) {
            return true;
        }

        // 2. English / Latin medical, technical & social keywords (case-insensitive)
        if (/[a-zA-Z]/.test(clean)) {
            var latinKeywords = /^(?:Al\s+Ahly|Senior\s+Medical|Orthomedics|Ottobock|Össur|Ossur|Laser|Botox|Filler|Prosthesis|Socket|CAT-?CAM|Technology|Matching|System|Roboting|Ranger|Laptop|Patient|Patients|Training|Offload|Prova|Quality|Medical|Company|Network|Center|Clinic|Ivan\s+Clinic|Thanks\s+to\s+Ivan\s+Clinic|Best\s+Solution|Back\s+Support|Solution|Support|Recommendation|High\s+Heels|Heels|Basilar|Blood\s+Flow|Basilar\s+Blood\s+Flow|Carotid|Doppler|Vascular|Stroke|Ultrasound|Surgery|Follow-?up|Checkup|Consultant|Complications|Investigations|Protocol|Instagram|Facebook|WhatsApp|TikTok|YouTube|Share|Like|Likes|Follow|Post|Posts|Reels|Story|Feedback|Review|Reviews|Session|Content|Subscribe|Brand|Location|Offer|Discount|Dermapen|HydraFacial|Profhilo|Skin\s+Booster|Peeling|Collagen|Skin\s+Type|Full\s+Body|Touch\s+Up|Whitening|Flat\s+Foot|Club\s+Foot|Air\s+Walker|Cooperation|Tour|Human\s+Error|Long\s+Term\s+Quality|After\s+Service|Service)$/i;
            if (latinKeywords.test(clean)) return true;
            // Any Latin word >= 3 letters that isn't a simple English filler
            var strippedLatin = clean.replace(/[^a-zA-Z]/g, '');
            if (strippedLatin.length >= 3 && !/^(the|and|or|in|on|at|to|of|for|is|are|was|were|a|an|it|its|by|from|with|as|so|if|but)$/i.test(strippedLatin)) {
                return true;
            }
        }

        // 3. Numbers with units, percentages, currencies, or ranges (e.g., "9 لـ 12", "12 سنة", "40 في المية", "50 جنيه", "درجة 3")
        if (/[0-9٠-٩]/.test(clean)) {
            if (/(?:\d+|[0-9٠-٩]+)\s*(?:%|في\s*الم[يى]ة|سنة|سنوات|سنين|ساعة|ساعات|يوم|ايام|أيام|اسبوع|اسابيع|أسبوع|أسبوعين|درجة|جنيه|دولار|شهر|شهور|كيلو|سم|متر|جلسة|جلسات)/i.test(clean)) {
                return true;
            }
            if (/(?:من\s+)?(?:\d+|[0-9٠-٩]+)\s*(?:إلى|الي|لـ|ل|حتى|أو|او)\s*(?:\d+|[0-9٠-٩]+)/i.test(clean)) {
                return true;
            }
            if (/^(?:لـ|ل|من|في)\s*(?:\d+|[0-9٠-٩]+)/i.test(clean)) {
                return true;
            }
        }

        // 4. Arabic Normalization for robust matching
        var norm = clean.replace(/[\u064B-\u065F\u0670\u0640]/g, '');
        norm = norm.replace(/[أإآ]/g, 'ا');
        var normHaa = norm.replace(/ة/g, 'ه');
        norm = norm.replace(/ى/g, 'ي');

        // 5. High-Impact Anchor / Topic Pillar Words (Goal, Habit, Treatment, Medication, Secret, Rule)
        var highImpactPattern = /^(?:و|ف|ب|ل|ك)?(?:ال)?(?:اساسيات|سر|اسرار|هدف|اهداف|هدفك|نتيجه|نتائج|عاده|عادات|عادتك|روتين|انضباط|سهر|علاج|علاجات|دواء|دوا|ادويه|جرعه|جرعات|فيتامين|فيتامينات|مكمل|مكملات|مغنيسيوم|ماغنيسيوم|كورتيزول|انسولين|هرمون|هرمونات|تشخيص|وقايه|شفاء|حل|حلول|اولويه|نصيحه|نصائح|خطوره|خطير|تحذير|ارق|توتر|تركيز|مناعه|طاقه|حرق|طريقه|طرق|فائده|فوائد|ميزه|مميزات|نجاح|تفوق|خطه|قاعده|قواعد|معلومه|معلومات|سبب|اسباب|تطور|تغيير|تجربه|تجارب|نظام)$/i;
        if (highImpactPattern.test(norm) || highImpactPattern.test(normHaa)) {
            return true;
        }

        // 6. Medical, Clinical, Anatomical & Cosmetic Arabic Terms
        var medicalPattern = /(?:الاطراف\s+الصناعيه|اطراف\s+صناعيه|القدم\s+السكري|قدم\s+سكري|مشط\s+القدم|مفصل\s+الكاحل|مفصل\s+الركبه|رباط\s+صليبي|علاج\s+طبيعي|عمود\s+فقري|غضروف|عظام|اعصاب|باسلر|بلاد\s+فلو|كاروتيد|دوبلر|فاسكولار|ستروك|سيرجري|تشيك\s+اب|فولو\s+اب|كونسلتانت|بروتوكول|ليزر|بوتوكس|فيلر|بروفايلو|ديرمابن|هيدرافيشل|كولاجين|تفتيح|تقشير|جلسات\s+ليزر|ازاله\s+الشعر|فلات\s+فوت|كلوب\s+فوت|اير\s+ووكر|سوكت|كاتكام|جبيره|حزام\s+ظهر)/i;
        if (medicalPattern.test(norm) || medicalPattern.test(normHaa)) {
            return true;
        }

        // 7. Doctor / Specialist Titles and Named Entities (avoid matching bare generic "في العيادة" / "المركز" without a name)
        var namedEntityPattern = /(?:(?:دكتور|دكتوره|استاذ|استاذه|مهندس|مهندسه|استشاري|اخصائي|طبيب|طبيبه|مستشفي|مستشفى|عيادات|عياده|مركز|معمل|شركه|شركة)\s+(?!ال(?:عياده|عيادة|مستشفي|مستشفى|مركز|معمل|شركه|شركة)$)[\u0600-\u06FFA-Za-z]{2,}|شركه\s+الاهلي|مستشفي\s+المقطم|مستشفى\s+المقطم|المقطم|ايفان\s+كلينك|اورثوميدكس|ارثوماتكس|اوتوبوك|اوسور|عيادات\s+صحه)/i;
        if (namedEntityPattern.test(norm) || namedEntityPattern.test(normHaa)) {
            return true;
        }

        // 7b. Active Session SUPER anyheroespro AI Hot Keywords Harmony
        try {
            var stRef = (typeof _state !== 'undefined' && _state) ? _state : (typeof window !== 'undefined' ? window._state : null);
            var hotList = stRef && stRef._superAnyheroesproPlan && Array.isArray(stRef._superAnyheroesproPlan.hot_keywords) ? stRef._superAnyheroesproPlan.hot_keywords : null;
            if (hotList && hotList.length > 0 && norm.length >= 3) {
                var hotStop = /^(?:احنا|انا|وانا|واحنا|هو|وهو|هي|وهي|انت|اللي|في|من|علي|على|عن|مع|الي|ما|يا|لا|ولا|ده|دي|دول|كده|عشان|علشان|كان|كل|بس)$/;
                if (!hotStop.test(norm)) {
                    for (var hki = 0; hki < hotList.length; hki++) {
                        var hkRaw = String((hotList[hki] && (hotList[hki].word || hotList[hki].keyword || hotList[hki])) || '').trim();
                        if (!hkRaw) continue;
                        var hkNorm = hkRaw.replace(/[\u064B-\u065F\u0670\u0640]/g, '').replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').toLowerCase();
                        if (hkNorm.length >= 3 && (norm.toLowerCase() === hkNorm || clean.toLowerCase() === hkRaw.toLowerCase())) {
                            return true;
                        }
                    }
                }
            }
        } catch (_) {}

        // 8. Compound phrase context checking
        if (contextText && typeof contextText === 'string') {
            var ctxNorm = contextText.replace(/[\u064B-\u065F\u0670\u0640]/g, '').replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي');
            if (/(?:الاطراف\s+الصناعيه|القدم\s+السكري|مشط\s+القدم|مفصل\s+الكاحل|مستشفي\s+المقطم|عيادات\s+صحه|الذكاء\s+الاصطناعي)/i.test(ctxNorm)) {
                if (norm.length >= 3 && ctxNorm.indexOf(norm) !== -1) {
                    if (/^(?:الاطراف|الصناعيه|القدم|السكري|الكاحل|الركبه|المقطم|الصناعية|الطبية|التخصصي)$/i.test(norm)) {
                        return true;
                    }
                }
            }
        }

        return false;
    }

    // ── Helper: Parse caption text into tokens, extracting HTML font tags as keywords ──
    function parseTokensFromCaptionText(rawText, startTime, endTime, isChunkImportant) {
        if (!rawText) return [];
        var str = String(rawText).trim();
        if (!str) return [];

        var tokens = [];
        var tagRegex = /<font[^>]*color=['"]?([^'">]+)['"]?[^>]*>([\s\S]*?)<\/font>/gi;
        var lastIndex = 0;
        var match;

        function addWords(subStr, isImp) {
            if (!subStr) return;
            var cleanedSub = subStr
                .replace(/<[^>]+>/g, '')
                .replace(/[\u2066\u2067\u2068\u2069\u200E\u200F\u202A-\u202E]/g, '')
                .replace(/\s*\[يُراجع\s*سمعياً\]\s*/g, ' ')
                .replace(/\s*\[الاسم\s*يُراجع\]\s*/g, ' ')
                .trim();
            if (typeof window !== 'undefined' && typeof window._sanitizeTextWithGoldenRules === 'function') {
                cleanedSub = window._sanitizeTextWithGoldenRules(cleanedSub);
            }
            var wList = cleanedSub.split(/\s+/).filter(Boolean);
            wList.forEach(function (w) {
                var cleanW = w.trim();
                if (cleanW) {
                    var wordIsImp = !!(isImp || isImportantKeyword(cleanW, cleanedSub));
                    tokens.push({
                        text: cleanW,
                        important: wordIsImp
                    });
                }
            });
        }

        while ((match = tagRegex.exec(str)) !== null) {
            if (match.index > lastIndex) {
                addWords(str.substring(lastIndex, match.index), isChunkImportant);
            }
            var fontInner = (match[2] || '').trim();
            if (fontInner) {
                addWords(fontInner, true);
            }
            lastIndex = tagRegex.lastIndex;
        }

        if (lastIndex < str.length) {
            addWords(str.substring(lastIndex), isChunkImportant);
        }

        if (tokens.length === 0) {
            addWords(str.replace(/<[^>]+>/g, ''), isChunkImportant);
        }

        var totalDur = Math.max(0.1, (endTime - startTime));
        var stepDur = totalDur / Math.max(1, tokens.length);
        return tokens.map(function (tk, ti) {
            return {
                text: tk.text,
                start: startTime + (ti * stepDur),
                end: startTime + ((ti + 1) * stepDur),
                important: tk.important
            };
        });
    }

    // ── Helper: Atomic Welder for "الـ" prefix and Numbers with units ──
    function weldCaptionTokens(tokens) {
        if (!tokens || tokens.length < 2) return tokens || [];
        var welded = [];
        var i = 0;
        while (i < tokens.length) {
            var cur = tokens[i];
            var next = (i + 1 < tokens.length) ? tokens[i + 1] : null;
            var next2 = (i + 2 < tokens.length) ? tokens[i + 2] : null;

            var curText = (cur.text || '').trim();
            var nextText = next ? (next.text || '').trim() : '';
            var next2Text = next2 ? (next2.text || '').trim() : '';

            var isNumToken = function (t) { return /^(?:\d+|[0-9٠-٩]+)(?:[.,\/:\-](?:\d+|[0-9٠-٩]+))*%?$/.test((t || '').trim()); };
            var isRangePrep = function (t) { return /^(لـ|ل|إلى|الي|حتى|او|أو)$/i.test((t || '').trim()); };
            var isUnitWord = function (t) { return /^(ساعة|ساعات|سنة|سنوات|أيام|ايام|يوم|شهر|شهور|أشهر|اشهر|درجة|درجات|كيلو|متر|سم|جنيه|دولار|مرة|مرات|دقيقة|دقائق|ثانية|ثواني|أسبوع|اسبوع|أسابيع|اسابيع|ملي|مللي|جرام|طن|لتر|فولت|واط|هرتز|ميجا|جيجا)$/i.test((t || '').trim()); };

            // -1. Slash / Colon / Dash separated numbers split across tokens (e.g. "20" + "/" + "9" -> "20/9", or "من" + "20" + "/" + "9" -> "من 20/9")
            if (/^(لـ|ل|من|في)$/i.test(curText) && next && isNumToken(nextText) && next2 && /^[\/:\-]$/.test(next2Text) && (i + 3 < tokens.length)) {
                var next3Slash = tokens[i + 3];
                var next3SlashText = (next3Slash.text || '').trim();
                if (isNumToken(next3SlashText)) {
                    var prepPre = (/^(لـ|ل)$/i.test(curText) ? 'لـ ' : (curText + ' '));
                    welded.push({
                        text: prepPre + nextText + next2Text + next3SlashText,
                        start: cur.start,
                        end: next3Slash.end,
                        important: !!(cur.important || next.important || next2.important || next3Slash.important)
                    });
                    i += 4;
                    continue;
                }
            }
            if (isNumToken(curText) && next && /^[\/:\-]$/.test(nextText) && next2 && isNumToken(next2Text)) {
                welded.push({
                    text: curText + nextText + next2Text,
                    start: cur.start,
                    end: next2.end,
                    important: !!(cur.important || next.important || next2.important)
                });
                i += 3;
                continue;
            }

            // 0. Full Number Ranges (e.g. "من 9 لـ 12 ساعة", "9 لـ 12 ساعة", "6 إلى 12 سنة")
            if (/^من$/i.test(curText) && next && isNumToken(nextText) && next2 && isRangePrep(next2Text) && (i + 3 < tokens.length)) {
                var next3 = tokens[i + 3];
                var next3Text = (next3.text || '').trim();
                if (isNumToken(next3Text)) {
                    var prepSym = (/^(لـ|ل)$/i.test(next2Text) ? 'لـ ' : (next2Text + ' '));
                    var rangeStr = 'من ' + nextText + ' ' + prepSym + next3Text;
                    var next4 = (i + 4 < tokens.length) ? tokens[i + 4] : null;
                    var next4Text = next4 ? (next4.text || '').trim() : '';
                    if (next4 && isUnitWord(next4Text)) {
                        welded.push({
                            text: rangeStr + ' ' + next4Text,
                            start: cur.start,
                            end: next4.end,
                            important: !!(cur.important || next.important || next2.important || next3.important || next4.important)
                        });
                        i += 5;
                        continue;
                    } else {
                        welded.push({
                            text: rangeStr,
                            start: cur.start,
                            end: next3.end,
                            important: !!(cur.important || next.important || next2.important || next3.important)
                        });
                        i += 4;
                        continue;
                    }
                }
            }

            if (isNumToken(curText) && next && isRangePrep(nextText) && next2 && isNumToken(next2Text)) {
                var prepSym = (/^(لـ|ل)$/i.test(nextText) ? 'لـ ' : (nextText + ' '));
                var rangeStr = curText + ' ' + prepSym + next2Text;
                var next3 = (i + 3 < tokens.length) ? tokens[i + 3] : null;
                var next3Text = next3 ? (next3.text || '').trim() : '';
                if (next3 && isUnitWord(next3Text)) {
                    welded.push({
                        text: rangeStr + ' ' + next3Text,
                        start: cur.start,
                        end: next3.end,
                        important: !!(cur.important || next.important || next2.important || next3.important)
                    });
                    i += 4;
                    continue;
                } else {
                    welded.push({
                        text: rangeStr,
                        start: cur.start,
                        end: next2.end,
                        important: !!(cur.important || next.important || next2.important)
                    });
                    i += 3;
                    continue;
                }
            }

            // 1. Preposition + Number (e.g. "لـ" / "ل" / "من" + "40" -> "لـ 40", "من 20/9")
            if (/^(لـ|ل|من)$/i.test(curText) && next && isNumToken(nextText)) {
                var prepNum = (/^(لـ|ل)$/i.test(curText) ? 'لـ ' : 'من ') + nextText;
                if (next2 && next2Text && !/^(لـ|ل|من|في|مع|عن|إلى|الي|على|علي|حتى|او|أو)$/i.test(next2Text)) {
                    var next3 = (i + 3 < tokens.length) ? tokens[i + 3] : null;
                    var next3Text = next3 ? (next3.text || '').trim() : '';
                    if (/^في$/i.test(next2Text) && /^(المية|الميه|المئة)$/i.test(next3Text)) {
                        welded.push({
                            text: prepNum + " في المية",
                            start: cur.start,
                            end: next3.end,
                            important: !!(cur.important || next.important || next2.important || next3.important)
                        });
                        i += 4;
                        continue;
                    }
                    if (isUnitWord(next2Text)) {
                        welded.push({
                            text: prepNum + " " + next2Text,
                            start: cur.start,
                            end: next2.end,
                            important: !!(cur.important || next.important || next2.important)
                        });
                        i += 3;
                        continue;
                    }
                }
                welded.push({
                    text: prepNum,
                    start: cur.start,
                    end: next.end,
                    important: !!(cur.important || next.important)
                });
                i += 2;
                continue;
            }

            // 2. Number + following unit word or "في المية" (NEVER merge arbitrary non-unit words onto numbers!)
            if (/^((?:لـ|ل|من|في)\s+)?(?:\d+|[0-9٠-٩]+)(?:[.,\/:\-](?:\d+|[0-9٠-٩]+))*%?$/i.test(curText) && next && nextText) {
                if (/^في$/i.test(nextText) && next2 && /^(المية|الميه|المئة)$/i.test(next2Text)) {
                    welded.push({
                        text: curText + " في المية",
                        start: cur.start,
                        end: next2.end,
                        important: !!(cur.important || next.important || next2.important)
                    });
                    i += 3;
                    continue;
                }
                if (isUnitWord(nextText)) {
                    welded.push({
                        text: curText + " " + nextText,
                        start: cur.start,
                        end: next.end,
                        important: !!(cur.important || next.important)
                    });
                    i += 2;
                    continue;
                }
            }

            // 3. Prefix welding ("الـ", "بالـ", "للـ", "كالـ", "فالـ", "والـ", "لـ", "بـ"):
            // Any token that is a prefix or ends with "الـ" or "ـ" MUST merge with next word as a single word!
            var isPrefixToken = /^(الـ|ال|بالـ|بال|للـ|لل|كالـ|كال|فالـ|فال|والـ|وال|لـ|بـ|كـ)$/i.test(curText) || curText.endsWith('الـ') || curText.endsWith('ـ');
            if (isPrefixToken && next && nextText) {
                var combined;
                if (hasLatinChars(nextText)) {
                    var basePrep = curText.replace(/[ـ\s]+$/, '');
                    combined = basePrep + 'ـ ' + nextText;
                } else if (curText.endsWith('ـ')) {
                    combined = curText + " " + nextText;
                } else if (/^(ال|بال|لل|كال|فال|وال)$/.test(curText)) {
                    combined = nextText.startsWith('ال') ? nextText : (curText + nextText);
                } else {
                    combined = curText + " " + nextText;
                }
                welded.push({
                    text: combined,
                    start: cur.start,
                    end: next.end,
                    acousticStart: typeof cur.acousticStart === 'number' ? cur.acousticStart : cur.start,
                    acousticEnd: typeof next.acousticEnd === 'number' ? next.acousticEnd : next.end,
                    important: !!(cur.important || next.important)
                });
                i += 2;
                continue;
            }

            // 3b. Zero Orphan Particles & Prepositions ("في", "من", "عن", "مع", "على", "إلى", "يا", "ما", "لا", "ولا", "و", "ف"):
            // Weld short prepositions/particles forward to their noun so the moving shape never highlights an isolated particle!
            var isOrphanPrep = /^(في|من|عن|مع|على|علي|إلى|الي|يا|ما|لا|ولا|و|ف)$/i.test(curText);
            if (isOrphanPrep && next && nextText && ((next.start - (cur.acousticEnd || cur.end)) <= 0.45)) {
                var mergedPrepText = (/^(و|ف)$/.test(curText) && !hasLatinChars(nextText))
                    ? (curText + nextText)
                    : (curText + ' ' + nextText);
                welded.push({
                    text: mergedPrepText,
                    start: cur.start,
                    end: next.end,
                    acousticStart: typeof cur.acousticStart === 'number' ? cur.acousticStart : cur.start,
                    acousticEnd: typeof next.acousticEnd === 'number' ? next.acousticEnd : next.end,
                    important: !!(cur.important || next.important)
                });
                i += 2;
                continue;
            }

            // 4. Default
            welded.push(cur);
            i++;
        }
        return welded;
    }

    // ── Helper: True Atomic Compound Entity Classifier (Displayed Together All At Once — "تعرض معاً") ──
    function isTrueAtomicCompoundText(text) {
        if (!text) return false;
        var t = String(text)
            .replace(/<[^>]+>/g, '')
            .replace(/[\u2066\u2067\u2068\u2069\u200E\u200F\u202A-\u202E]/g, '')
            .replace(/\s+/g, ' ')
            .trim();
        if (!t || t.split(/\s+/).length < 2) return false;
        if (typeof window !== 'undefined' && typeof window._isTrueAtomicCompoundEntity === 'function') {
            try { if (window._isTrueAtomicCompoundEntity(t)) return true; } catch (_) {}
        }
        if (/\s+(وأنا|وانا|أنا|وهو|هو|وهي|هي|واحنا|إحنا|احنا|وانت|انت|وانتي|انتي|لما|علشان|عشان|و|ف)$/i.test(t)) {
            return false;
        }
        var core = t.replace(/^(?:مع|لـ|من|في|على|علي|إلى|الي|عن|بـ|كـ|يا|و|ف)\s+/i, '').trim();

        // Preposition + Number / Number Ranges
        if (/^(?:لـ|ل|من|في|إلى|الي|مع|عن)\s+(?:\d+|[0-9٠-٩]+)(?:[.,\/:\-](?:\d+|[0-9٠-٩]+))*%?$/i.test(t)) return true;
        if (/^(?:من\s+)?(?:\d+|[0-9٠-٩]+)\s*(?:إلى|الي|لـ|ل|حتى|او|أو)\s*(?:\d+|[0-9٠-٩]+)/i.test(t)) return true;

        function checkCore(s) {
            if (!s || s.split(/\s+/).length < 2) return false;
            // 1. Greetings & Salutations
            if (/^(السلام\s+عليكم(\s+ورحمة\s+الله(\s+وبركاته)?)?|وعليكم\s+السلام(\s+ورحمة\s+الله(\s+وبركاته)?)?|صباح\s+الخير|مساء\s+الخير|أهلاً\s+وسهلاً|اهلا\s+وسهلا|أهلاً\s+بكم|مرحباً\s+بكم)/i.test(s)) return true;
            // 2. Religious expressions & Du'aa
            if (/^(الحمد\s*لله|ولله\s+الحمد|(?:إن|ان|إِنْ)\s*شاء\s*الله|ما\s*شاء\s*الله|بسم\s+الله(\s+الرحمن\s+الرحيم)?|جزاك\s+الله(\s+(?:خيراً|خيرا|خير))?|صلى\s+الله(\s+عليه\s+وسلم)?|صل\s+الله(\s+عليه\s+وسلم)?|لا\s+(?:إله|اله)\s+(?:إلا|الا)\s+الله|لا\s+حول\s+ولا\s+قوة\s+(?:إلا|الا)\s+بالله|بارك\s+الله(\s+فيك)?|سبحان\s+الله|(?:أستغفر|استغفر)\s+الله|الله\s+(?:أكبر|اكبر)|تبارك\s+الله|توكلنا\s+على\s+الله|حسبنا\s+الله)/i.test(s)) return true;
            // 3. Titles + Doctor / Specialist / Personal Names
            if (/^(دكتور|دكتورة|أستاذ|أستاذة|مهندس|مهندسة|بروفيسور|استشاري|استشارية|طبيب|طبيبة|شيخ|حاج|كابتن|مستر|مس|Dr\.?|Doctor)\s+[^\s]+(\s+[^\s]+)?$/i.test(s)) return true;
            // 4. Companies, Hospitals, Clinics, Centers & Organizations
            if (/^(Al\s+Ahly|Senior\s+Medical|Orthomedics|Ottobock|Össur|Ivan\s+Clinic|Thanks\s+to\s+Ivan|(?:و|ف)?(?:ك|ل|ب)?شركة\s+الأهلي|(?:و)?مستشفى\s+المقطم|عيادات\s+صحة)/i.test(s)) return true;
            if (/^(?:و|ف)?(?:ك|ل|ب)?(شركة|شركه|مستشفى|مستشفي|مجموعة|مجموعه|مركز|عيادة|عياده|عيادات|مجمع|مؤسسة|مؤسسه|منظمة|منظمه|شبكة|شبكه|مخبر|معمل|صيدلية|صيدليه)\s+[^\s]+(\s+[^\s]+)?(\s+(الطبية|الطبيه|طبية|طبيه|التخصصي|التخصصية|العالمي|العالمية|المتكامل|الدولية|الدولي))?$/i.test(s)) return true;
            // 5. Multi-word English compound medical/technical/brand terms
            if (/^(High\s+Heels|Blood\s+Flow|Basilar\s+Blood\s+Flow|Basilar\s+Artery|Carotid\s+Artery|CAT-CAM\s+Technology|Human\s+Error|Long\s+Term\s+Quality|After\s+Service|Best\s+Solution|Back\s+Support|Vaccine\s+Campaign|First\s+Priority|Skin\s+Type\s+\d+|Full\s+Body|Touch\s+Up|Laser\s+Hair\s+Removal|Skin\s+Booster|HydraFacial\s+Session|Laser\s+Clinic|Patient\s+Selection|Air\s+Walker|Flat\s+Foot|Club\s+Foot)/i.test(s)) return true;
            if (/^[A-Za-z][a-zA-Z0-9\-\.]+(\s+[A-Za-z0-9][a-zA-Z0-9\-\.]*)+$/.test(s)) return true;
            // 6. Arabic compound medical & technical specializations
            if (/^(الأطراف\s+الصناعية|بالأطراف\s+الصناعية|القدم\s+السكري|مشط\s+القدم|مفصل\s+الكاحل|مفصل\s+الركبة|قطع\s+رباط\s+صليبي|رباط\s+صليبي|حب\s+الشباب|آثار\s+الحبوب|آثار\s+حب\s+الشباب|الذكاء\s+الاصطناعي|البطاقة\s+الرقمية|علاج\s+طبيعي|العلاج\s+الطبيعي|عمود\s+فقري|العمود\s+الفقري|أمراض\s+المخ\s+والأعصاب|جراحة\s+القلب\s+والصدر|حملة\s+الإنفلونزا|حملة\s+الـ\s+Influenza|الهالات\s+السوداء|تساقط\s+الشعر|خشونة\s+الركبة|جفاف\s+البشرة|المسام\s+الواسعة|الخطوط\s+الرفيعة)/i.test(s)) return true;
            // 7. Numbers + Units / Percentages / Durations
            if (/^((?:لـ|ل|من|في|إلى|الي|مع|عن)\s+)?(?:\d+|[0-9٠-٩]+)(?:\.\d+)?%?\s+(?:في\s+المية|في\s+الميه|في\s+المئة|بالمية|بالمئة|ساعة|ساعات|سنة|سنوات|سنين|أيام|ايام|يوم|شهر|شهور|أشهر|اشهر|درجة|درجات|كيلو|متر|سم|مللي|ملي|جرام|جنيه|دولار|ريال|درهم|يورو|مرة|مرات|دقيقة|دقائق|ثانية|ثواني|أسبوع|اسبوع|أسابيع|اسابيع|جلسة|جلسات|حالة|حالات|مريض|مرضى|شخص|فرع|فروع|دكتور|جهاز|نقطة|خطوة|خطوات)$/i.test(s)) return true;
            if (/^(لمدة\s+(?:\d+|[0-9٠-٩]+)\s+[^\s]+|درجة\s+(?:\d+|[0-9٠-٩]+)|بعد\s+(?:أسبوعين|اسبوعين|شهرين|يومين|سنتين)|كل\s+سنة\s+و(?:انت|أنت)\s+طيب)$/i.test(s)) return true;
            return false;
        }

        return checkCore(t) || (core !== t && checkCore(core));
    }

    // ── 4. Chunking & Word Processing ──
    function splitCaptionsToChunks(captionsList, params) {
        if (!captionsList || captionsList.length === 0) return [];
        params = params || getCaptionRenderParams();

        // 👑 Harmonized Cross-Tab Phrase, Atomic Compound & Keyword Chunker:
        // - Normal spoken words coalesce into readable 2-3 word white-text sentence lines so the Green Shape moves word-by-word in ultra-tight acoustic sync.
        // - True Compound Entities (greetings, religious phrases, companies/hospitals, doctor+name, compound medical/English terms, numbers+units) display together all at once ("تعرض معاً").
        // - Highlighted Keywords (`important: true` / `hotKeyword`) isolate onto their own atomic Orange (#FD7D00) chunk with bounce/shake & volumetric glow ("مرة واحدة").
        function assignSubWordTimings(rawParts, cueObj, cStart, cEnd, cueIsImp) {
            var acStart = (cueObj && typeof cueObj.acousticStart === 'number') ? Math.max(cStart, cueObj.acousticStart) : cStart;
            var acEnd = (cueObj && typeof cueObj.acousticEnd === 'number' && cueObj.acousticEnd > acStart)
                ? Math.min(cEnd, cueObj.acousticEnd)
                : cEnd;
            var span = Math.max(0.06, acEnd - acStart);
            var existingWords = Array.isArray(cueObj.words) ? cueObj.words.filter(function (w) {
                return w && String(w.text || w.word || '').replace(/<[^>]+>/g, '').trim().length > 0 &&
                    typeof w.start === 'number' && typeof w.end === 'number' && w.end > w.start;
            }) : [];

            var cacheWords = [];
            var sbCacheRef = (typeof _state !== 'undefined' && _state && _state.sessionSuperAnyheroesproCache)
                ? _state.sessionSuperAnyheroesproCache
                : (typeof window !== 'undefined' ? window._anyheroesproSessionCache : null);
            var cacheWordsMatchTimebase = Boolean(
                sbCacheRef &&
                Array.isArray(sbCacheRef.rawWords) &&
                (sbCacheRef.source !== 'superAnyheroesproMontage' || sbCacheRef.rawWordsTimebase === 'timeline')
            );
            if (existingWords.length < rawParts.length && cacheWordsMatchTimebase) {
                cacheWords = sbCacheRef.rawWords.filter(function (rw) {
                    if (!rw || typeof rw.start !== 'number' || typeof rw.end !== 'number') return false;
                    var rwMid = (rw.start + rw.end) * 0.5;
                    return rwMid >= (acStart - 0.035) && rwMid <= (acEnd + 0.035);
                });
            }

            var sourceTimingList = existingWords.length >= rawParts.length ? existingWords : (cacheWords.length >= rawParts.length ? cacheWords : null);
            var hasMixedImp = existingWords.some(function (w) { return !!w.important; }) && existingWords.some(function (w) { return !w.important; });

            if (sourceTimingList && sourceTimingList.length > 0 && rawParts.length > 1) {
                var out = [];
                var totalSrc = sourceTimingList.length;
                for (var idx = 0; idx < rawParts.length; idx++) {
                    var lo = Math.min(totalSrc - 1, Math.floor((idx * totalSrc) / rawParts.length));
                    var hi = Math.max(lo, Math.min(totalSrc - 1, Math.floor(((idx + 1) * totalSrc) / rawParts.length) - 1));
                    var sTime = Math.max(cStart, Math.min(cEnd - 0.04, sourceTimingList[lo].start));
                    var rawWordEnd = (typeof sourceTimingList[hi].acousticEnd === 'number' && sourceTimingList[hi].acousticEnd > sTime)
                        ? sourceTimingList[hi].acousticEnd
                        : sourceTimingList[hi].end;
                    var eTime = Math.max(sTime + 0.04, Math.min(cEnd, rawWordEnd));
                    if (out.length > 0 && sTime < out[out.length - 1].end) {
                        sTime = out[out.length - 1].end;
                        eTime = Math.max(sTime + 0.04, eTime);
                    }
                    var partImp = (hasMixedImp && existingWords[lo])
                        ? !!existingWords[lo].important
                        : (isChoreographyManagedStream ? Boolean(cueIsImp) : (cueIsImp || isImportantKeyword(rawParts[idx], '')));
                    out.push({
                        text: rawParts[idx],
                        start: sTime,
                        end: eTime,
                        acousticStart: sTime,
                        acousticEnd: eTime,
                        important: partImp
                    });
                }
                if (out.length > 0) {
                    out[0].start = cStart;
                    out[out.length - 1].end = Math.max(out[out.length - 1].start + 0.04, cEnd);
                }
                return out;
            }

            // Proportional character-weight timing over the true acoustic speech span [acStart .. acEnd]
            var weights = rawParts.map(function (pt) {
                return Math.max(1.5, pt.replace(/[^\p{L}\p{N}]/gu, '').length + 1.2);
            });
            var totalW = weights.reduce(function (acc, val) { return acc + val; }, 0) || 1;
            var curT = acStart;
            return rawParts.map(function (pt, pIdx) {
                var sliceDur = (pIdx === rawParts.length - 1) ? Math.max(0.04, acEnd - curT) : Math.max(0.04, (weights[pIdx] / totalW) * span);
                var wStart = (pIdx === 0) ? cStart : curT;
                var wAcEnd = (pIdx === rawParts.length - 1) ? Math.max(wStart + 0.04, acEnd) : Math.min(acEnd, wStart + sliceDur);
                var wEnd = (pIdx === rawParts.length - 1) ? Math.max(wStart + 0.04, cEnd) : wAcEnd;
                curT = wAcEnd;
                var partImp = (hasMixedImp && existingWords[pIdx])
                    ? !!existingWords[pIdx].important
                    : (isChoreographyManagedStream ? Boolean(cueIsImp) : (cueIsImp || isImportantKeyword(pt, '')));
                return {
                    text: pt,
                    start: wStart,
                    end: wEnd,
                    acousticStart: wStart,
                    acousticEnd: wAcEnd,
                    important: partImp
                };
            });
        }

        var isOption5Stream = captionsList.some(function (c) { return Boolean(c && c.smartRulesOption5); }) ||
            Boolean(params && params.preserveOption5Atomic);
        var isChoreographyManagedStream = captionsList.some(function (c) { return Boolean(c && c.choreographyManaged); });
        var maxWords = params.max_words_per_line || 3;
        var maxChars = params.max_chars_per_line || 30;
        if (maxWords <= 0) maxWords = 3;
        if (maxChars <= 0) maxChars = 30;
        var safeMaxChars = maxWords > 3 ? maxChars : Math.min(maxChars, 28);

        function getRealWordCount(str) {
            if (!str) return 0;
            return str.trim().split(/\s+/).filter(Boolean).length;
        }

        function hasNumberRange(str) {
            if (!str) return false;
            return /(?:من\s+)?(?:\d+|[0-9٠-٩]+)\s*(?:إلى|الي|لـ|ل|حتى|او|أو)\s*(?:\d+|[0-9٠-٩]+)/i.test(str);
        }

        // Partition a contiguous buffer of purely normal tokens into balanced 2-3 word moving-shape sentence chunks
        function partitionNormalTokenRun(normalRun) {
            if (!normalRun || normalRun.length === 0) return [];
            var weldedNorm = weldCaptionTokens(normalRun);
            if (weldedNorm.length === 0) return [];

            // Promote any multi-word welded compounds or newly recognized keywords inside the token stream!
            var items = [];
            var idx = 0;
            while (idx < weldedNorm.length) {
                var matchedCompoundLen = 0;
                var matchedCompoundText = '';
                var matchedCompoundImp = false;

                // Sliding lookahead (up to 5 tokens) to weld split greetings/compounds from plain SRTs (e.g. "السلام" + "عليكم" + "ورحمة" + "الله" + "وبركاته" or "القدم" + "السكري")
                // Skip compound promotion when user explicitly selected 1-word solo mode (maxWords === 1) or uniform subtitle mode (is_all_green && maxWords >= 5)
                var allowCompoundPromotion = (maxWords > 1) && !(params.is_all_green && maxWords >= 5);
                var maxSpan = allowCompoundPromotion ? Math.min(5, weldedNorm.length - idx) : 0;
                for (var spanLen = maxSpan; spanLen >= 2; spanLen--) {
                    var canJoin = true;
                    for (var g = 0; g < spanLen - 1; g++) {
                        var gapG = weldedNorm[idx + g + 1].start - (weldedNorm[idx + g].acousticEnd || weldedNorm[idx + g].end);
                        if (gapG > 0.38) { canJoin = false; break; }
                    }
                    if (!canJoin) continue;
                    var candSlice = weldedNorm.slice(idx, idx + spanLen);
                    var candTxt = candSlice.map(function (x) { return x.text; }).join(' ');
                    if (isTrueAtomicCompoundText(candTxt)) {
                        matchedCompoundLen = spanLen;
                        matchedCompoundText = candTxt;
                        matchedCompoundImp = !params.is_all_green && (
                            isChoreographyManagedStream
                                ? candSlice.some(function (x) { return !!x.important; })
                                : (candSlice.some(function (x) { return !!x.important; }) || isImportantKeyword(candTxt, candTxt))
                        );
                        break;
                    }
                }

                if (matchedCompoundLen >= 2) {
                    var compWords = weldedNorm.slice(idx, idx + matchedCompoundLen).map(function (cw) {
                        return Object.assign({}, cw, { important: matchedCompoundImp });
                    });
                    items.push({
                        kind: matchedCompoundImp ? 'atomic_keyword' : 'atomic_compound',
                        chunk: {
                            text: matchedCompoundText,
                            start: compWords[0].start,
                            end: compWords[compWords.length - 1].end,
                            words: compWords,
                            important: matchedCompoundImp,
                            isAtomicCompound: true,
                            atomicOption5: isOption5Stream
                        }
                    });
                    idx += matchedCompoundLen;
                    continue;
                }

                var tk = weldedNorm[idx];
                var tkIsTrueComp = allowCompoundPromotion && isTrueAtomicCompoundText(tk.text);
                var tkIsImp = !params.is_all_green && (
                    isChoreographyManagedStream
                        ? Boolean(tk.important)
                        : (Boolean(tk.important) || isImportantKeyword(tk.text, tk.text))
                );
                if (tkIsImp || tkIsTrueComp) {
                    var singleParts = tk.text.split(/\s+/).filter(Boolean);
                    var singleSubWords = singleParts.length > 1
                        ? assignSubWordTimings(singleParts, tk, tk.start, tk.end, tkIsImp).map(function (sw) { sw.important = tkIsImp; return sw; })
                        : [Object.assign({}, tk, { important: tkIsImp })];
                    items.push({
                        kind: tkIsImp ? 'atomic_keyword' : 'atomic_compound',
                        chunk: {
                            text: tk.text,
                            start: tk.start,
                            end: tk.end,
                            words: weldCaptionTokens(singleSubWords),
                            important: tkIsImp,
                            isAtomicCompound: tkIsTrueComp,
                            atomicOption5: isOption5Stream
                        }
                    });
                } else {
                    items.push({ kind: 'normal_token', token: Object.assign({}, tk, { important: false }) });
                }
                idx++;
            }

            // Now group contiguous 'normal_token' sub-runs into balanced 2..maxWords moving-shape chunks
            var outChunks = [];
            var subRun = [];

            function flushSubRun() {
                if (subRun.length === 0) return;
                var segChunks = [];
                var curWords = [];
                var curChars = 0;

                for (var s = 0; s < subRun.length; s++) {
                    var w = subRun[s];
                    var wLen = w.text.length + 1;
                    var prevEnd = curWords.length > 0 ? (curWords[curWords.length - 1].acousticEnd || curWords[curWords.length - 1].end) : w.start;
                    var isSilence = curWords.length > 0 && ((w.start - prevEnd) > 0.45);
                    var curRealCount = curWords.reduce(function (acc, it) { return acc + getRealWordCount(it.text); }, 0);
                    var curHasRange = curWords.some(function (it) { return hasNumberRange(it.text); });
                    var incHasRange = hasNumberRange(w.text);
                    var isRangeBreak = curWords.length > 0 && ((curHasRange && incHasRange) || (curRealCount + getRealWordCount(w.text) > Math.max(4, maxWords + 1)));

                    if (
                        curWords.length >= maxWords ||
                        (curChars + wLen > safeMaxChars && curWords.length > 0) ||
                        isRangeBreak ||
                        isSilence
                    ) {
                        segChunks.push({
                            words: curWords,
                            brokeOnSilence: isSilence
                        });
                        curWords = [];
                        curChars = 0;
                    }
                    curWords.push(w);
                    curChars += wLen;
                }
                if (curWords.length > 0) {
                    segChunks.push({ words: curWords, brokeOnSilence: false });
                }

                // Smart Balanced Rebalancing: avoid 1-word leftover straggler (e.g. 3 + 1 -> 2 + 2) so BOTH chunks get moving green shape!
                if (maxWords >= 3 && segChunks.length >= 2) {
                    for (var b = 1; b < segChunks.length; b++) {
                        var prevSeg = segChunks[b - 1];
                        var curSeg = segChunks[b];
                        if (curSeg.words.length === 1 && prevSeg.words.length >= 3 && !prevSeg.brokeOnSilence) {
                            var movedWord = prevSeg.words[prevSeg.words.length - 1];
                            var gapToStraggler = curSeg.words[0].start - (movedWord.acousticEnd || movedWord.end);
                            var combinedChars = movedWord.text.length + 1 + curSeg.words[0].text.length;
                            if (gapToStraggler <= 0.45 && combinedChars <= safeMaxChars + 4) {
                                prevSeg.words.pop();
                                curSeg.words.unshift(movedWord);
                            }
                        }
                    }
                }

                segChunks.forEach(function (sc) {
                    if (!sc.words || sc.words.length === 0) return;
                    outChunks.push({
                        text: sc.words.map(function (it) { return it.text; }).join(' '),
                        start: sc.words[0].start,
                        end: sc.words[sc.words.length - 1].end,
                        words: sc.words,
                        important: false,
                        isAtomicCompound: false,
                        atomicOption5: isOption5Stream
                    });
                });
                subRun = [];
            }

            items.forEach(function (it) {
                if (it.kind === 'normal_token') {
                    subRun.push(it.token);
                } else {
                    flushSubRun();
                    outChunks.push(it.chunk);
                }
            });
            flushSubRun();
            return outChunks;
        }

        // Build unified stream across all input captions (SI Option 5, SUPER anyheroespro Post-Montage, SRT, or Raw Words)
        var finalChunks = [];
        var pendingNormalTokens = [];

        function flushPendingNormalTokens() {
            if (pendingNormalTokens.length === 0) return;
            var built = partitionNormalTokenRun(pendingNormalTokens);
            for (var bi = 0; bi < built.length; bi++) {
                finalChunks.push(built[bi]);
            }
            pendingNormalTokens = [];
        }

        captionsList.forEach(function (c) {
            if (!c) return;
            var rawCueStr = String(c.text || c.word || '').trim();
            if (!rawCueStr) return;
            var hasInlineFontTag = /<font[^>]*color=/i.test(rawCueStr);
            var cleanCueText = rawCueStr
                .replace(/<[^>]+>/g, '')
                .replace(/[\u2066\u2067\u2068\u2069\u200E\u200F\u202A-\u202E]/g, '')
                .replace(/\s*\[يُراجع\s*سمعياً\]\s*/g, ' ')
                .replace(/\s*\[الاسم\s*يُراجع\]\s*/g, ' ')
                .replace(/\s+/g, ' ')
                .trim();
            if (!cleanCueText) return;

            var cStart = typeof c.start === 'number' ? c.start : parseFloat(c.start || 0);
            var cEnd = typeof c.end === 'number' ? c.end : parseFloat(c.end || (cStart + 0.25));
            if (!(cEnd > cStart)) cEnd = cStart + 0.18;

            // If a cue has mixed inline <font> tags (e.g. edited SRT line with 1 orange word inside a sentence), parse per-token tags
            if (hasInlineFontTag && !c.smartRulesOption5) {
                var inlineTokens = parseTokensFromCaptionText(rawCueStr, cStart, cEnd, false);
                inlineTokens.forEach(function (itk) {
                    if (params.is_all_green) itk.important = false;
                    pendingNormalTokens.push(itk);
                });
                return;
            }

            // Note: If an upstream preposition was attached to a normal pronoun/noun (e.g. "إحنا مبسوطين") it is NOT a true compound entity -> unpacks into real timed words!
            var cueIsTrueComp = Boolean(c.isAtomicCompound) || isTrueAtomicCompoundText(cleanCueText);
            var cueIsKw = !params.is_all_green && (
                isChoreographyManagedStream
                    ? Boolean(c.important)
                    : (Boolean(c.important) || Boolean(c.hotKeyword) || isImportantKeyword(cleanCueText, cleanCueText))
            );

            // If trailing normal preposition was left at end of pendingNormalTokens right before an atomic entity/keyword (e.g. "في" before "مستشفى المقطم"), weld it onto the entity!
            // Skip for choreographyManaged streams because orphan prepositions were already merged upstream before locking choreography timestamps.
            if (!c.choreographyManaged && (cueIsKw || cueIsTrueComp) && pendingNormalTokens.length > 0) {
                var lastPend = pendingNormalTokens[pendingNormalTokens.length - 1];
                if (lastPend && /^(في|من|عن|مع|على|علي|إلى|الي|لـ|بـ|كـ|يا)$/i.test(lastPend.text) && (cStart - (lastPend.acousticEnd || lastPend.end)) <= 0.40) {
                    pendingNormalTokens.pop();
                    cleanCueText = lastPend.text + ' ' + cleanCueText;
                    cStart = lastPend.start;
                    cueIsTrueComp = true;
                }
            }

            if (cueIsKw || cueIsTrueComp) {
                flushPendingNormalTokens();
                var compParts = cleanCueText.split(/\s+/).filter(Boolean);
                var timedComp = assignSubWordTimings(compParts, c, cStart, cEnd, cueIsKw).map(function (sw) {
                    sw.important = cueIsKw;
                    return sw;
                });
                var weldedCompWords = weldCaptionTokens(timedComp).map(function (sw) {
                    sw.important = cueIsKw;
                    return sw;
                });
                finalChunks.push({
                    text: cleanCueText,
                    start: cStart,
                    end: cEnd,
                    words: weldedCompWords,
                    important: cueIsKw,
                    isAtomicCompound: true,
                    atomicOption5: isOption5Stream,
                    choreographyManaged: Boolean(c.choreographyManaged),
                    choreographyMasterHit: Boolean(c.choreographyMasterHit),
                    choreographyHitId: c.choreographyHitId || null,
                    choreographyCategory: c.choreographyCategory || null,
                    choreographyAction: c.choreographyAction || null,
                    choreographySfx: c.choreographySfx || null,
                    choreographyShine: Boolean(c.choreographyShine || cueIsKw)
                });
                return;
            }

            // Normal cue (1-word Option 5 cue OR multi-word normal sentence): unpack to exact acoustic sub-words so consecutive normal cues coalesce into 2-3 word moving-shape sentences!
            var normParts = cleanCueText.split(/\s+/).filter(Boolean);
            var timedNorm = assignSubWordTimings(normParts, c, cStart, cEnd, false);
            for (var ni = 0; ni < timedNorm.length; ni++) {
                if (params.is_all_green) timedNorm[ni].important = false;
                pendingNormalTokens.push(timedNorm[ni]);
            }
        });

        flushPendingNormalTokens();

        if (!params.is_all_green) {
            finalChunks = ensureKeywordIsolationOnChunks(finalChunks, params);
        }
        return finalChunks;
    }

    // Helper: Split any mixed chunks so that keywords always reside strictly on their own line
    function ensureKeywordIsolationOnChunks(chunks, params) {
        if (!chunks || chunks.length === 0) return chunks;
        params = params || getCaptionRenderParams();
        if (params.is_all_green) return chunks;

        var newChunks = [];

        chunks.forEach(function (chunk) {
            if (chunk && chunk.isAtomicCompound) {
                newChunks.push(chunk);
                return;
            }
            var rawWords = (chunk.words || []).filter(function (w) {
                return w && typeof w.text === 'string' && w.text.trim().length > 0;
            });
            if (rawWords.length === 0) return;

            var hasImportant = rawWords.some(function (w) { return !!w.important; });
            var hasNormal = rawWords.some(function (w) { return !w.important; });

            if (!hasImportant || !hasNormal) {
                chunk.words = rawWords;
                chunk.text = rawWords.map(function (w) { return w.text; }).join(' ');
                chunk.important = hasImportant;
                newChunks.push(chunk);
                return;
            }

            // Mixed chunk detected! Split into contiguous blocks
            var subWords = [];
            var currentIsKeyword = !!rawWords[0].important;

            rawWords.forEach(function (w, wi) {
                var wIsKw = !!w.important;
                if (wIsKw !== currentIsKeyword && subWords.length > 0) {
                    newChunks.push({
                        text: subWords.map(function (item) { return item.text; }).join(' '),
                        start: subWords[0].start,
                        end: subWords[subWords.length - 1].end,
                        words: subWords,
                        important: currentIsKeyword
                    });
                    subWords = [];
                    currentIsKeyword = wIsKw;
                }
                subWords.push(w);
                if (wi === rawWords.length - 1 && subWords.length > 0) {
                    newChunks.push({
                        text: subWords.map(function (item) { return item.text; }).join(' '),
                        start: subWords[0].start,
                        end: subWords[subWords.length - 1].end,
                        words: subWords,
                        important: currentIsKeyword
                    });
                }
            });
        });

        return newChunks;
    }

    // Helper: Re-partition all words into clean chunks based on the currently selected keyword mode
    function repartitionEditedChunks(params) {
        params = params || getCaptionRenderParams();
        var chunks = (window.g_captions_styled && window.g_captions_styled.editedCaptions && window.g_captions_styled.editedCaptions.chunks) || [];
        if (chunks.length === 0) return;

        var allWords = [];
        chunks.forEach(function (c) {
            var words = (c.words || []).filter(function (w) {
                return w && typeof w.text === 'string' && w.text.trim().length > 0;
            });
            words.forEach(function (w) {
                var cleanW = (w.text || '').replace(/<[^>]+>/g, '').trim();
                var isImp = !!(w.important || isImportantKeyword(cleanW, c.text));
                allWords.push({
                    text: cleanW,
                    start: w.start,
                    end: w.end,
                    important: isImp
                });
            });
        });

        if (allWords.length === 0) return;

        var newChunks = splitCaptionsToChunks(allWords, params);
        window.g_captions_styled.editedCaptions.chunks = newChunks;
        window.g_captions_styled.pushHistory();
        var safeIdx = Math.max(0, Math.min(window.g_captions_styled.focusedCaptionChunkIndex || 0, newChunks.length - 1));
        renderCaptionsPreview(safeIdx, 0);
        renderTranscriptEditor();
    }

    // ── 5. Canvas Preview & Visual Rendering ──
    var safeZoneImages = {};

    function loadSafeZoneImage(zoneName, callback) {
        if (!zoneName || zoneName === 'none') {
            if (callback) callback(null);
            return;
        }
        if (safeZoneImages[zoneName]) {
            if (callback) callback(safeZoneImages[zoneName]);
            return;
        }
        var img = new Image();
        var map = {
            tiktok: 'assets/safe-zones/tiktok-zone.svg',
            ig_reels: 'assets/safe-zones/ig-reels-zone.svg',
            yt_shorts: 'assets/safe-zones/yt-shorts-zone.svg',
            fb_reels: 'assets/safe-zones/fb-reels-zone.svg'
        };
        img.src = map[zoneName] || map.tiktok;
        img.onload = function () {
            safeZoneImages[zoneName] = img;
            if (callback) callback(img);
        };
    }

    function getEffectiveDisplayMode(params) {
        if (!params) return 'karaoke-box';
        if (params.display_mode === 'word-by-word') return 'word-by-word';
        if (params.display_mode === 'karaoke-box' || params.animation_box) return 'karaoke-box';
        return 'plain';
    }

    function buildChunkHighlightSteps(chunk, params) {
        var rawWords = (chunk && chunk.words) || [];
        var words = rawWords.filter(function (w) {
            return w && typeof w.text === 'string' && w.text.trim().length > 0;
        });
        var cStart = chunk && typeof chunk.start === 'number' ? chunk.start : 0;
        var cEnd = chunk && typeof chunk.end === 'number' ? chunk.end : (cStart + 0.35);
        if (words.length === 0) {
            return [{ startWordIdx: 0, endWordIdx: 0, start: cStart, end: Math.max(cStart + 0.08, cEnd), isKeyword: !!(chunk && chunk.important && !params.is_all_green) }];
        }

        var mode = getEffectiveDisplayMode(params);
        var isWholeAtomicCompound = Boolean(chunk && chunk.isAtomicCompound);
        if (mode === 'plain' || words.length === 1 || isWholeAtomicCompound) {
            var singleKw = params && params.is_all_green ? false : Boolean((chunk && chunk.important) || words.some(function (w) { return !!w.important; }));
            return [{
                startWordIdx: 0,
                endWordIdx: words.length - 1,
                start: cStart,
                end: Math.max(cStart + 0.08, cEnd),
                isKeyword: singleKw,
                isAtomicCompound: isWholeAtomicCompound
            }];
        }

        var steps = [];
        for (var w = 0; w < words.length; w++) {
            var isKw = (params && params.is_all_green) ? false : !!words[w].important;
            var kEnd = w;
            if (isKw) {
                while (kEnd < words.length - 1 && words[kEnd + 1].important) {
                    kEnd++;
                }
            }
            var sTime = typeof words[w].start === 'number' ? words[w].start : cStart;
            var rawEnd = typeof words[kEnd].end === 'number' ? words[kEnd].end : cEnd;
            var nextWordStart = (kEnd + 1 < words.length && typeof words[kEnd + 1].start === 'number') ? words[kEnd + 1].start : null;
            var eTime = rawEnd;
            if (kEnd === words.length - 1) {
                eTime = Math.max(rawEnd, cEnd);
            } else if (nextWordStart !== null && nextWordStart > sTime + 0.03) {
                // Seamless acoustic handoff: transition highlight pill to next word at the exact millisecond nextWordStart begins!
                eTime = nextWordStart;
            }
            if (steps.length > 0 && sTime < steps[steps.length - 1].end) {
                sTime = steps[steps.length - 1].end;
            }
            eTime = Math.max(sTime + 0.04, eTime);
            steps.push({
                startWordIdx: w,
                endWordIdx: kEnd,
                start: sTime,
                end: eTime,
                isKeyword: isKw
            });
            w = kEnd;
        }
        if (steps.length > 0) {
            steps[0].start = Math.min(steps[0].start, cStart);
            steps[steps.length - 1].end = Math.max(steps[steps.length - 1].end, cEnd, steps[steps.length - 1].start + 0.05);
        }
        return steps;
    }

    function resolveChunkStepAtTime(chunk, timeSec, params) {
        var steps = buildChunkHighlightSteps(chunk, params);
        if (steps.length === 0) return { stepIndex: 0, step: { startWordIdx: 0, endWordIdx: 0, start: 0, end: 0.3, isKeyword: false }, prevWordIdx: null, steps: [] };
        var idx = 0;
        for (var i = 0; i < steps.length; i++) {
            if (timeSec >= steps[i].start && timeSec <= steps[i].end) {
                idx = i;
                break;
            }
            if (timeSec > steps[i].end) {
                idx = i;
            }
        }
        var cur = steps[idx];
        var prevWordIdx = idx > 0 ? steps[idx - 1].startWordIdx : null;
        return { stepIndex: idx, step: cur, prevWordIdx: prevWordIdx, steps: steps };
    }

    function computeShapeAnimTransform(params, animState, isKeyword, chunkIndex) {
        animState = animState || {};
        var elapsed = Math.max(0, typeof animState.elapsedSec === 'number' ? animState.elapsedSec : 0.28);
        var dur = Math.max(0.12, typeof animState.durationSec === 'number' ? animState.durationSec : 0.8);
        var tW = Math.max(0, typeof animState.wordElapsedSec === 'number' ? animState.wordElapsedSec : 0.28);
        var isLive = !!animState.isPlaying || !!animState.isExport;

        var boxScaleX = 1.0;
        var boxScaleY = 1.0;
        var boxOffsetX = 0;
        var boxOffsetY = 0;
        var boxRotRad = 0;
        var chunkScale = 1.0;
        var chunkRotRad = 0;
        var chunkAlpha = 1.0;
        var textBlurPx = 0;

        var hasPopAnim = !!(params.animation && params.animation_pop);
        var hasBoxPop = !!params.animation_box_pop || !!(isKeyword && params.keyword_glow);
        var textMotion = params.text_motion || 'elastic-3d-pop';
        var kwMotion = params.keyword_motion || 'volumetric-shimmer';

        // 1. Elastic spring overshoot + damped impact shake ("اهتزازة الشيب") + 10 Studio Motion Presets
        if (isLive && textMotion === 'sapphire-glide' && tW < 0.22) {
            var gEase = 1 - Math.pow(1 - Math.min(1, tW / 0.22), 3);
            boxOffsetY += (1 - gEase) * 18;
            chunkAlpha = Math.min(chunkAlpha, 0.25 + 0.75 * gEase);
        } else if (isLive && textMotion === 'kinetic-whip' && tW < 0.24) {
            var wEase = 1 - Math.pow(1 - Math.min(1, tW / 0.24), 3);
            var whipOver = tW < 0.11 ? (0.76 + 0.38 * (tW / 0.11)) : (1.14 - 0.14 * ((tW - 0.11) / 0.13));
            boxScaleX *= whipOver;
            boxScaleY *= whipOver;
            boxOffsetX += (1 - wEase) * -22;
            boxRotRad += (1 - wEase) * -0.06;
        } else if (isLive && textMotion === 'magnetic-slam' && tW < 0.20) {
            var slP = Math.min(1, tW / 0.20);
            var slScale = slP < 0.55 ? (1.42 - 0.50 * (slP / 0.55)) : (0.92 + 0.08 * ((slP - 0.55) / 0.45));
            boxScaleX *= slScale;
            boxScaleY *= slScale;
            boxOffsetY += (1 - slP) * -14;
        } else if (isLive && textMotion === 'flip-3d-reveal' && tW < 0.24) {
            var flP = 1 - Math.pow(1 - Math.min(1, tW / 0.24), 3);
            boxScaleY *= Math.max(0.18, flP);
            boxOffsetY += (1 - flP) * 12;
            chunkAlpha = Math.min(chunkAlpha, 0.2 + 0.8 * flP);
        } else if (isLive && textMotion === 'bouncy-spring' && tW < 0.34) {
            var spDamp = Math.exp(-tW * 10.5);
            var spOsc = 1 + 0.24 * spDamp * Math.cos(tW * 34.0);
            boxScaleX *= spOsc;
            boxScaleY *= (2 - spOsc);
            boxOffsetY += -Math.abs(Math.sin(tW * 24.0)) * spDamp * 14;
        } else if (isLive && textMotion === 'velvet-blur-in' && tW < 0.20) {
            var vbP = Math.min(1, tW / 0.20);
            textBlurPx = Math.max(textBlurPx, (1 - vbP) * 7.5);
            chunkAlpha = Math.min(chunkAlpha, 0.3 + 0.7 * vbP);
            boxScaleX *= (0.94 + 0.06 * vbP);
            boxScaleY *= (0.94 + 0.06 * vbP);
        }
        if (isLive && textMotion !== 'none' && (hasPopAnim || hasBoxPop || params.wiggle)) {
            if (tW < 0.28 && (hasPopAnim || hasBoxPop)) {
                var popRamp = 1.0;
                if (tW < 0.08) {
                    var p0 = tW / 0.08;
                    popRamp = 0.80 + 0.33 * (1 - Math.pow(1 - p0, 2));
                } else if (tW < 0.17) {
                    var p1 = (tW - 0.08) / 0.09;
                    popRamp = 1.13 - 0.17 * p1;
                } else {
                    var p2 = (tW - 0.17) / 0.11;
                    popRamp = 0.96 + 0.04 * (1 - Math.pow(1 - p2, 2));
                }
                boxScaleX *= popRamp;
                boxScaleY *= popRamp;
            }
            if (tW < 0.32 && (hasBoxPop || params.wiggle || (isKeyword && kwMotion === 'impact-shake'))) {
                var damp = Math.exp(-tW * 12.0);
                var ampMult = isKeyword ? (kwMotion === 'impact-shake' ? 1.45 : 1.15) : 0.85;
                boxRotRad += Math.sin(tW * 42.0) * damp * 0.045 * ampMult;
                boxOffsetY += -Math.abs(Math.sin(tW * 26.0)) * damp * 7.5 * ampMult;
                boxScaleX *= (1.0 + Math.sin(tW * 30.0) * damp * 0.045);
                boxScaleY *= (1.0 - Math.sin(tW * 30.0) * damp * 0.035);
            }
        }
        if (isLive && isKeyword && kwMotion === 'neon-pulse') {
            var kPulse = 1 + 0.045 * Math.sin(elapsed * 9.0);
            boxScaleX *= kPulse;
            boxScaleY *= kPulse;
        } else if (isLive && isKeyword && kwMotion === 'heartbeat-punch' && tW < 0.36) {
            var hb = 1 + 0.14 * Math.pow(Math.max(0, Math.sin(tW * 26.0)), 2) * Math.exp(-tW * 5.0);
            boxScaleX *= hb;
            boxScaleY *= hb;
        } else if (isLive && isKeyword && kwMotion === 'tilt-pop-3d' && tW < 0.28) {
            var tp = Math.exp(-tW * 10.0);
            boxRotRad += ((chunkIndex || 0) % 2 === 0 ? 1 : -1) * 0.085 * tp;
            boxScaleX *= (1 + 0.12 * tp);
            boxScaleY *= (1 + 0.12 * tp);
        }

        // 2. Continuous Organic Wiggle (#checkbox-captions-graphics-wiggle)
        if (params.wiggle) {
            var wFreq = Math.max(0.5, params.wiggle_frequency || 4);
            var wAmp = Math.max(0, params.wiggle_amplitude || 8);
            var phase = elapsed * wFreq * Math.PI * 2;
            boxOffsetX += Math.sin(phase) * (wAmp * 0.85);
            boxOffsetY += Math.cos(phase * 0.78) * (wAmp * 0.55);
            boxRotRad += Math.sin(phase * 0.92) * (wAmp * 0.0055);
        }

        // 3. Whole-Chunk Grow, Tilt, Fade, Blur
        if (params.animation && params.animation_grow) {
            var gProg = Math.min(1, elapsed / Math.max(0.18, dur));
            chunkScale *= (0.94 + 0.10 * gProg);
        }
        if (params.tilt) {
            var tiltDeg = (typeof params.tilt_amount === 'number' ? params.tilt_amount : 5);
            var cIdx = (typeof chunkIndex === 'number' ? chunkIndex : (animState.chunkIndex || 0));
            chunkRotRad = ((cIdx % 2 === 0 ? 1 : -1) * tiltDeg * Math.PI) / 180;
        }
        if (params.animation_fade) {
            var fDur = Math.min(0.18, dur * 0.28);
            var useIn = params.animation_fade_in !== false;
            var useOut = params.animation_fade_out !== false;
            if (useIn && elapsed < fDur && fDur > 0) {
                chunkAlpha = Math.min(chunkAlpha, Math.max(0.05, elapsed / fDur));
            }
            if (useOut && (dur - elapsed) < fDur && fDur > 0) {
                chunkAlpha = Math.min(chunkAlpha, Math.max(0.05, (dur - elapsed) / fDur));
            }
        }
        if (params.animation_blur && isLive && tW < 0.10) {
            textBlurPx = (1 - (tW / 0.10)) * 5.5;
        }

        // 4. Orange Volumetric Keyword Shimmer & Halo Pulse
        var sweepProgress = ((elapsed * 0.92 + 0.15) % 1.25);
        var glowPulse = 0.5 + 0.5 * Math.sin(elapsed * 6.5);

        return {
            boxScaleX: boxScaleX,
            boxScaleY: boxScaleY,
            boxOffsetX: boxOffsetX,
            boxOffsetY: boxOffsetY,
            boxRotRad: boxRotRad,
            chunkScale: chunkScale,
            chunkRotRad: chunkRotRad,
            chunkAlpha: chunkAlpha,
            textBlurPx: textBlurPx,
            sweepProgress: sweepProgress,
            glowPulse: glowPulse
        };
    }

    function computeWordGroupBoxRects(allPositionedWords, lineLayouts, targetWordIdx, words, params, lineHeight, kPadX, kPadY, forceWholeCompound) {
        if (!words || words.length === 0) return [];
        var safeIdx = Math.max(0, Math.min(words.length - 1, targetWordIdx || 0));
        var targetObj = words[safeIdx];
        var isTargetKw = params.is_all_green ? false : !!(targetObj && targetObj.important);
        var grpIndices = [];
        if (forceWholeCompound) {
            for (var fc = 0; fc < words.length; fc++) grpIndices.push(fc);
        } else if (isTargetKw) {
            var s = safeIdx;
            while (s > 0 && words[s - 1].important) s--;
            var e = safeIdx;
            while (e < words.length - 1 && words[e + 1].important) e++;
            for (var k = s; k <= e; k++) grpIndices.push(k);
        } else {
            grpIndices.push(safeIdx);
        }

        var rects = [];
        lineLayouts.forEach(function (ll) {
            var grpOnLine = allPositionedWords.filter(function (pw) {
                return pw.lineIndex === ll.lineIndex && grpIndices.indexOf(pw.origIndex) !== -1;
            });
            if (grpOnLine.length > 0) {
                var minX = Infinity;
                var maxX = -Infinity;
                grpOnLine.forEach(function (pw) {
                    if (pw.x < minX) minX = pw.x;
                    if (pw.x + pw.width > maxX) maxX = pw.x + pw.width;
                });
                if (minX !== Infinity && maxX !== -Infinity) {
                    rects.push({
                        x: minX - kPadX,
                        y: ll.centerY - (lineHeight / 2) - kPadY,
                        w: (maxX - minX) + (kPadX * 2),
                        h: lineHeight + (kPadY * 2),
                        lineIndex: ll.lineIndex,
                        isKeywordGroup: isTargetKw
                    });
                }
            }
        });
        return rects;
    }

    function renderCaptionsPreview(chunkIndex, wordIndex, animState) {
        var canvas = document.getElementById('captions-canvas-container-canvas');
        if (!canvas) return;
        var ctx = canvas.getContext('2d');
        if (!ctx) return;

        var params = getCaptionRenderParams();
        var chunks = window.g_captions_styled.editedCaptions.chunks || [];
        if (chunks.length === 0) {
            // Draw empty placeholder
            canvas.width = 1080;
            canvas.height = 1920;
            ctx.clearRect(0, 0, canvas.width, canvas.height);
            ctx.fillStyle = '#1e1b2e';
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            ctx.fillStyle = '#6b7280';
            ctx.font = 'bold 36px Montserrat, Cairo, sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('🎙️ قم بتفريغ الفيديو من تاب الذكاء الاصطناعي للمعاينة', canvas.width / 2, canvas.height / 2);
            return;
        }

        if (typeof chunkIndex !== 'number' || chunkIndex < 0) chunkIndex = window.g_captions_styled.focusedCaptionChunkIndex || 0;
        if (chunkIndex >= chunks.length) chunkIndex = chunks.length - 1;
        window.g_captions_styled.focusedCaptionChunkIndex = chunkIndex;

        var chunk = chunks[chunkIndex];
        if (!chunk) return;

        if (typeof wordIndex !== 'number' || wordIndex < 0) wordIndex = window.g_captions_styled.focusedCaptionWordIndex || 0;
        if (wordIndex >= (chunk.words ? chunk.words.length : 1)) wordIndex = (chunk.words ? chunk.words.length : 1) - 1;
        window.g_captions_styled.focusedCaptionWordIndex = wordIndex;

        // Sequence Resolution (standard 9:16 Shorts 1080x1920)
        var seqW = 1080;
        var seqH = 1920;
        canvas.width = seqW;
        canvas.height = seqH;
        var baseDir = params.text_direction || 'rtl';
        if (params.language_mode === 'ar') {
            baseDir = 'rtl';
        } else if (params.language_mode === 'en') {
            baseDir = 'ltr';
        } else if (baseDir === 'auto') {
            var hasArabic = (chunk.words || []).some(function (w) { return isArabicToken(w.text); }) || isArabicToken(chunk.text);
            baseDir = hasArabic ? 'rtl' : 'ltr';
        }
        canvas.dir = 'ltr';
        if ('direction' in ctx) {
            ctx.direction = 'ltr';
        }
        ctx.clearRect(0, 0, seqW, seqH);

        // Dark checkerboard / video preview background
        ctx.fillStyle = '#0a0a0c';
        ctx.fillRect(0, 0, seqW, seqH);

        // Center line guides
        ctx.strokeStyle = 'rgba(255,255,255,0.06)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(seqW / 2, 0);
        ctx.lineTo(seqW / 2, seqH);
        ctx.moveTo(0, seqH / 2);
        ctx.lineTo(seqW, seqH / 2);
        ctx.stroke();

        // Safe Zones Overlay
        var safeZoneType = $('#select-captions-safezone').val();
        if (safeZoneType && safeZoneType !== 'none') {
            loadSafeZoneImage(safeZoneType, function (img) {
                if (img) {
                    ctx.drawImage(img, 0, 0, seqW, seqH);
                }
            });
        }

        // Draw Caption Chunk
        var previewAnim = animState || {
            chunkIndex: chunkIndex,
            elapsedSec: 0.25,
            durationSec: Math.max(0.2, (chunk.end || 0.8) - (chunk.start || 0)),
            wordElapsedSec: 0.12,
            wordDurationSec: 0.4,
            isPlaying: false
        };
        drawCaptionChunkOnContext(ctx, chunk, wordIndex, params, seqW, seqH, previewAnim);
    }

    function drawCaptionChunkOnContext(ctx, chunk, activeWordIdx, params, canvasW, canvasH, animState) {
        var rawWords = chunk.words || [];
        var words = rawWords.filter(function (w) {
            return w && typeof w.text === 'string' && w.text.trim().length > 0;
        }).map(function (w) {
            return params && params.profanity_enabled
                ? Object.assign({}, w, { text: maskCaptionWordIfBlocked(w.text, params) })
                : w;
        });
        if (words.length === 0) return;

        if (typeof activeWordIdx !== 'number' || activeWordIdx < 0) activeWordIdx = 0;
        if (activeWordIdx >= words.length) activeWordIdx = words.length - 1;

        var fontSize = params.font_size || 64;
        var fontWeight = params.font_weight || '800';
        var fontStyle = params.font_style_italic ? 'italic ' : '';
        var shapeStyle = params.shape_style || '3d-glassy';

        // Calculate dynamic letter & word spacing in pixels
        var letterSpacingPx = (params.font_letter_spacing / 100) * (fontSize * 0.1);
        var wordSpacingPx = (params.font_word_spacing / 100) * (fontSize * 0.25);

        if ('letterSpacing' in ctx) {
            ctx.letterSpacing = letterSpacingPx + 'px';
        }
        if ('wordSpacing' in ctx) {
            ctx.wordSpacing = wordSpacingPx + 'px';
        }
        if ('direction' in ctx) {
            ctx.direction = 'ltr';
        }

        // Calculate positions
        var posX = canvasW * params.horizontal_position;
        var posY = canvasH * params.vertical_position;
        var lineHeight = fontSize * 1.30;

        var effectiveMode = getEffectiveDisplayMode(params);

        // ── MODE A: WORD-BY-WORD SOLO (Atomic presentation for compound keywords) ──
        if (effectiveMode === 'word-by-word') {
            var activeWord = words[activeWordIdx] || words[0];
            var displayText = activeWord.text;
            var isKeyword = params.is_all_green ? false : !!activeWord.important;

            if (chunk && chunk.isAtomicCompound) {
                displayText = words.map(function (item) { return item.text; }).join(' ');
            } else if (isKeyword) {
                // Atomic presentation: Merge contiguous keywords together so they never split word-by-word
                var sIdx = activeWordIdx;
                while (sIdx > 0 && words[sIdx - 1].important) sIdx--;
                var eIdx = activeWordIdx;
                while (eIdx < words.length - 1 && words[eIdx + 1].important) eIdx++;
                displayText = words.slice(sIdx, eIdx + 1).map(function (item) { return item.text; }).join(' ');
            }

            var shapeAnimA = computeShapeAnimTransform(params, animState, isKeyword, animState && animState.chunkIndex);
            var baseDir = params.text_direction || 'rtl';
            if (params.language_mode === 'ar') {
                baseDir = 'rtl';
            } else if (params.language_mode === 'en') {
                baseDir = 'ltr';
            } else if (baseDir === 'auto') {
                var hasArInChunkOrTrack = isArabicToken(displayText) ||
                    words.some(function (w) { return isArabicToken(w.text); }) ||
                    (g_captions_styled && g_captions_styled.editedCaptions && g_captions_styled.editedCaptions.some(function (c) { return isArabicToken(c.text); }));
                baseDir = hasArInChunkOrTrack ? 'rtl' : 'ltr';
            }

            var activeWeight = (params.animation && params.animation_bold) ? '900' : '900';
            var activeFontSize = (params.animation && params.animation_pop) ? Math.round(fontSize * 1.08) : fontSize;
            var baseFontFamily = getWordFontFamily('نص', params);
            ctx.font = fontStyle + activeWeight + ' ' + activeFontSize + 'px "' + baseFontFamily + '", sans-serif';
            var spaceWidth = ctx.measureText(' ').width + wordSpacingPx;

            var segments = decomposeBilingualToken(displayText, baseDir);
            var modeARuns = [];
            var curModeARun = null;
            segments.forEach(function (s) {
                s.font = getWordFontFamily(s.text, params);
                ctx.font = fontStyle + activeWeight + ' ' + activeFontSize + 'px "' + s.font + '", sans-serif';
                s.width = ctx.measureText(s.text).width;
                if (!curModeARun || curModeARun.dir !== s.dir) {
                    curModeARun = { dir: s.dir, items: [] };
                    modeARuns.push(curModeARun);
                }
                curModeARun.items.push(s);
            });

            var totalW = 0;
            modeARuns.forEach(function (r, rIdx) {
                var rW = 0;
                r.items.forEach(function (item, idx) {
                    rW += item.width;
                    if (idx < r.items.length - 1) {
                        var nextItem = r.items[idx + 1];
                        var gap = (item.tightAfter || nextItem.tightBefore) ? 0 : spaceWidth;
                        item._gapAfter = gap;
                        rW += gap;
                    } else {
                        item._gapAfter = 0;
                    }
                });
                r.width = rW;
                totalW += rW;
                if (rIdx < modeARuns.length - 1) {
                    var lastInRun = r.items[r.items.length - 1];
                    var firstInNext = modeARuns[rIdx + 1].items[0];
                    var runGap = ((lastInRun && lastInRun.tightAfter) || (firstInNext && firstInNext.tightBefore)) ? 0 : spaceWidth;
                    r._runGapAfter = runGap;
                    totalW += runGap;
                } else {
                    r._runGapAfter = 0;
                }
            });

            // Position segments respecting Arabic RTL vs English LTR flow and BiDi runs
            if (baseDir === 'rtl') {
                var runCursorA = posX + (totalW / 2);
                modeARuns.forEach(function (r) {
                    if (r.dir === 'rtl') {
                        var wCur = runCursorA;
                        r.items.forEach(function (s) {
                            s.x = wCur - s.width;
                            wCur -= (s.width + (s._gapAfter || 0));
                        });
                    } else {
                        var wCur = runCursorA - r.width;
                        r.items.forEach(function (s) {
                            s.x = wCur;
                            wCur += (s.width + (s._gapAfter || 0));
                        });
                    }
                    runCursorA -= (r.width + (r._runGapAfter || 0));
                });
            } else {
                var runCursorA = posX - (totalW / 2);
                modeARuns.forEach(function (r) {
                    if (r.dir === 'ltr') {
                        var wCur = runCursorA;
                        r.items.forEach(function (s) {
                            s.x = wCur;
                            wCur += (s.width + (s._gapAfter || 0));
                        });
                    } else {
                        var wCur = runCursorA + r.width;
                        r.items.forEach(function (s) {
                            s.x = wCur - s.width;
                            wCur -= (s.width + (s._gapAfter || 0));
                        });
                    }
                    runCursorA += (r.width + (r._runGapAfter || 0));
                });
            }

            // Generous, mathematically locked horizontal and vertical padding to prevent ANY overflow
            var wBoxPadX = Math.max(34, Math.round(activeFontSize * 0.48) + (params.box_offset || 20));
            var wBoxPadY = Math.max(16, Math.round(activeFontSize * 0.22) + (params.box_offset_y || 12));

            var bW = totalW + (wBoxPadX * 2);
            var bH = (activeFontSize * 1.32) + (wBoxPadY * 2);
            var bX = posX - (bW / 2);
            var bY = posY - (bH / 2) + (params.box_position_y_offset || 0);
            var bRadius = (shapeStyle === 'curvy-pill' || shapeStyle === '3d-glassy') ? Math.min(bH / 2, 32) : (params.box_corner_radius || 16);

            var aCenterX = posX;
            var aCenterY = posY + (params.box_position_y_offset || 0);

            ctx.save();
            ctx.globalAlpha = shapeAnimA.chunkAlpha;
            if (shapeAnimA.textBlurPx > 0.2 && 'filter' in ctx) {
                ctx.filter = 'blur(' + shapeAnimA.textBlurPx.toFixed(1) + 'px)';
            }
            ctx.translate(aCenterX + shapeAnimA.boxOffsetX, aCenterY + shapeAnimA.boxOffsetY);
            ctx.rotate(shapeAnimA.chunkRotRad + shapeAnimA.boxRotRad);
            ctx.scale(shapeAnimA.chunkScale * shapeAnimA.boxScaleX, shapeAnimA.chunkScale * shapeAnimA.boxScaleY);
            ctx.translate(-aCenterX, -aCenterY);

            // Active Word / Keyword Highlight Box (draw ONLY when box or animation_box is active)
            if (params.box || params.animation_box) {
                ctx.save();
                ctx.globalAlpha *= (params.box ? (params.box_opacity || 0.95) : (params.animation_box_opacity || 0.95));

                if (shapeStyle === '3d-glassy') {
                    draw3DGlassyBox(ctx, bX, bY, bW, bH, bRadius, isKeyword, {
                        isAnimated: isKeyword && params.keyword_glow,
                        glowEnabled: params.keyword_glow,
                        glowPulse: shapeAnimA.glowPulse,
                        sweepProgress: shapeAnimA.sweepProgress,
                        baseColor: params.animation_box ? params.animation_box_colour : params.normal_box_colour,
                        keywordColor: params.keyword_box_colour || '#FD7D00'
                    });
                } else {
                    var boxCol = isKeyword ? (params.keyword_box_colour || '#FD7D00') : (params.animation_box ? (params.animation_box_colour || '#8B5CF6') : (params.normal_box_colour || params.box_colour || '#0E6640'));
                    if (isKeyword && params.keyword_glow) {
                        ctx.shadowColor = 'rgba(253, 125, 0, ' + (0.65 + shapeAnimA.glowPulse * 0.25).toFixed(2) + ')';
                        ctx.shadowBlur = 24 + shapeAnimA.glowPulse * 14;
                    }
                    ctx.fillStyle = boxCol;
                    roundedRect(ctx, bX, bY, bW, bH, bRadius, true, false);
                }
                ctx.restore();
            }

            // Word / Keyword Text (100% white, centered, crisp shadow)
            ctx.save();
            if ('direction' in ctx) ctx.direction = 'ltr';
            if ('letterSpacing' in ctx) ctx.letterSpacing = letterSpacingPx + 'px';
            if ('wordSpacing' in ctx) ctx.wordSpacing = wordSpacingPx + 'px';
            ctx.textAlign = 'left';
            ctx.textBaseline = 'middle';

            var textDrawY = posY + (params.box_position_y_offset || 0);

            if (params.animation && params.animation_glow) {
                ctx.shadowColor = params.animation_glow_colour || '#00E5FF';
                ctx.shadowBlur = 24;
                ctx.shadowOffsetX = 0;
                ctx.shadowOffsetY = 0;
            } else if (params.shadow) {
                ctx.shadowColor = params.shadow_colour || '#000000';
                var shadowDirRad = (params.shadow_direction || 135) * Math.PI / 180;
                var shadowDist = params.shadow_offset || 4;
                ctx.shadowOffsetX = Math.cos(shadowDirRad) * shadowDist;
                ctx.shadowOffsetY = Math.sin(shadowDirRad) * shadowDist;
                ctx.shadowBlur = params.shadow_blur || 10;
            } else if (shapeStyle === '3d-glassy') {
                ctx.shadowColor = 'rgba(0, 0, 0, 0.65)';
                ctx.shadowOffsetX = 0;
                ctx.shadowOffsetY = 2;
                ctx.shadowBlur = 4;
            }

            segments.forEach(function (s) {
                ctx.font = fontStyle + activeWeight + ' ' + activeFontSize + 'px "' + s.font + '", sans-serif';
                if (params.outline) {
                    ctx.strokeStyle = params.outline_colour || '#000000';
                    ctx.lineWidth = params.outline_width || 6;
                    ctx.lineJoin = 'round';
                    ctx.strokeText(s.text, s.x, textDrawY);
                }
                ctx.fillStyle = isKeyword ? (params.keyword_font_colour || '#FFFFFF') : (params.normal_font_colour || '#FFFFFF');
                ctx.fillText(s.text, s.x, textDrawY);
            });

            ctx.restore();
            ctx.restore();
            return;
        }

        // ── MODE B & C: KARAOKE-BOX, BOX FOLLOW & PLAIN (BiDi Multi-Line Run-Based Layout) ──
        var activeWordObjPre = words[activeWordIdx] || words[0];
        var isKeywordActivePre = params.is_all_green ? false : !!(activeWordObjPre && activeWordObjPre.important);
        var chunkAnim = computeShapeAnimTransform(params, animState, isKeywordActivePre, animState && animState.chunkIndex);

        // 1. Measure spaces and base font
        var baseFontFamily = getWordFontFamily('نص', params);
        ctx.font = fontStyle + fontWeight + ' ' + fontSize + 'px "' + baseFontFamily + '", sans-serif';
        var spaceWidth = ctx.measureText(' ').width + wordSpacingPx;

        // 2. Determine Base Reading Direction (before decomposing bilingual tokens so numbers/slashes inherit paragraph direction)
        var baseDir = params.text_direction || 'rtl';
        if (params.language_mode === 'ar') {
            baseDir = 'rtl';
        } else if (params.language_mode === 'en') {
            baseDir = 'ltr';
        } else if (baseDir === 'auto') {
            var hasArabic = words.some(function (w) { return isArabicToken(w.text); }) ||
                (g_captions_styled && g_captions_styled.editedCaptions && g_captions_styled.editedCaptions.some(function (c) { return isArabicToken(c.text); }));
            baseDir = hasArabic ? 'rtl' : 'ltr';
        }

        // 3. Measure each word and its sub-tokens at consistent base layout geometry (prevents inactive white words from jittering)
        var wordEntries = [];
        words.forEach(function (w, i) {
            var subTokens = decomposeBilingualToken(w.text, baseDir);
            var isWordActive = (effectiveMode === 'karaoke-box' && i === activeWordIdx);
            var wordWeight = fontWeight + ' ';
            var wordFontSize = fontSize;

            var tokenItems = [];
            var wordWidth = 0;
            subTokens.forEach(function (st, stIdx) {
                var wFont = getWordFontFamily(st.text, params);
                ctx.font = fontStyle + wordWeight + wordFontSize + 'px "' + wFont + '", sans-serif';
                var m = ctx.measureText(st.text);
                var nextSt = (stIdx + 1 < subTokens.length) ? subTokens[stIdx + 1] : null;
                var isTightGap = !!(st.tightAfter || (nextSt && nextSt.tightBefore));
                tokenItems.push({
                    origIndex: i,
                    text: st.text,
                    font: wFont,
                    width: m.width,
                    dir: st.dir,
                    tightBefore: !!st.tightBefore,
                    tightAfter: !!st.tightAfter,
                    important: params.is_all_green ? false : !!w.important,
                    isActive: isWordActive
                });
                wordWidth += m.width;
                if (stIdx < subTokens.length - 1 && !isTightGap) {
                    wordWidth += spaceWidth;
                }
            });

            wordEntries.push({
                origIndex: i,
                wordObj: w,
                tokens: tokenItems,
                width: wordWidth,
                important: params.is_all_green ? false : !!w.important,
                isActive: isWordActive
            });
        });

        // 4. Auto Multi-Line Wrapping: If phrase exceeds safe frame width, wrap under each other
        var safeCanvasW = canvasW || (ctx && ctx.canvas ? ctx.canvas.width : 1080);
        var maxSafeLineWidth = Math.round(safeCanvasW * 0.78); // ~842px on 1080p, safely within video margins

        var linesOfWords = [];
        var curLine = [];
        var curLineWidth = 0;

        wordEntries.forEach(function (we) {
            var addedWidth = (curLine.length === 0) ? we.width : (spaceWidth + we.width);
            if (curLine.length > 0 && (curLineWidth + addedWidth > maxSafeLineWidth)) {
                linesOfWords.push({ words: curLine, width: curLineWidth });
                curLine = [];
                curLineWidth = 0;
            }
            curLine.push(we);
            curLineWidth += (curLine.length === 1 ? we.width : (spaceWidth + we.width));
        });
        if (curLine.length > 0) {
            linesOfWords.push({ words: curLine, width: curLineWidth });
        }

        var numLines = linesOfWords.length;
        var lineSpacing = lineHeight * 1.18;
        var totalBlockHeight = (numLines - 1) * lineSpacing + lineHeight;
        var blockCenterY = posY + (params.box_position_y_offset || 0);
        var startLineY = blockCenterY - (totalBlockHeight / 2) + (lineHeight / 2);

        var allPositionedWords = [];
        var lineLayouts = [];

        // 5. Layout words along each line preserving BiDi run order and tight slash/number spacing
        linesOfWords.forEach(function (lineObj, lIdx) {
            var lineCenterY = (numLines === 1) ? blockCenterY : (startLineY + (lIdx * lineSpacing));

            var lineRuns = [];
            var currentRun = null;
            lineObj.words.forEach(function (we) {
                we.tokens.forEach(function (t) {
                    if (!currentRun || currentRun.dir !== t.dir) {
                        currentRun = {
                            dir: t.dir,
                            words: []
                        };
                        lineRuns.push(currentRun);
                    }
                    currentRun.words.push(t);
                });
            });

            var lineTotalW = 0;
            lineRuns.forEach(function (r, rIdx) {
                var rW = 0;
                r.words.forEach(function (item, idx) {
                    rW += item.width;
                    if (idx < r.words.length - 1) {
                        var nextItem = r.words[idx + 1];
                        var gap = (item.tightAfter || nextItem.tightBefore) ? 0 : spaceWidth;
                        item._gapAfter = gap;
                        rW += gap;
                    } else {
                        item._gapAfter = 0;
                    }
                });
                r.width = rW;
                lineTotalW += rW;
                if (rIdx < lineRuns.length - 1) {
                    var lastInRun = r.words[r.words.length - 1];
                    var firstInNext = lineRuns[rIdx + 1].words[0];
                    var runGap = ((lastInRun && lastInRun.tightAfter) || (firstInNext && firstInNext.tightBefore)) ? 0 : spaceWidth;
                    r._runGapAfter = runGap;
                    lineTotalW += runGap;
                } else {
                    r._runGapAfter = 0;
                }
            });

            var lineLeft = posX - (lineTotalW / 2);
            var lineRight = posX + (lineTotalW / 2);

            if (baseDir === 'rtl') {
                var runCursor = lineRight;
                lineRuns.forEach(function (r) {
                    if (r.dir === 'rtl') {
                        var wordCursor = runCursor;
                        r.words.forEach(function (item) {
                            item.x = wordCursor - item.width;
                            item.lineCenterY = lineCenterY;
                            item.lineIndex = lIdx;
                            wordCursor -= (item.width + (item._gapAfter || 0));
                            allPositionedWords.push(item);
                        });
                    } else {
                        var wordCursor = runCursor - r.width;
                        r.words.forEach(function (item) {
                            item.x = wordCursor;
                            item.lineCenterY = lineCenterY;
                            item.lineIndex = lIdx;
                            wordCursor += (item.width + (item._gapAfter || 0));
                            allPositionedWords.push(item);
                        });
                    }
                    runCursor -= (r.width + (r._runGapAfter || 0));
                });
            } else {
                var runCursor = lineLeft;
                lineRuns.forEach(function (r) {
                    if (r.dir === 'ltr') {
                        var wordCursor = runCursor;
                        r.words.forEach(function (item) {
                            item.x = wordCursor;
                            item.lineCenterY = lineCenterY;
                            item.lineIndex = lIdx;
                            wordCursor += (item.width + (item._gapAfter || 0));
                            allPositionedWords.push(item);
                        });
                    } else {
                        var wordCursor = runCursor + r.width;
                        r.words.forEach(function (item) {
                            item.x = wordCursor - item.width;
                            item.lineCenterY = lineCenterY;
                            item.lineIndex = lIdx;
                            wordCursor -= (item.width + (item._gapAfter || 0));
                            allPositionedWords.push(item);
                        });
                    }
                    runCursor += (r.width + (r._runGapAfter || 0));
                });
            }

            lineLayouts.push({
                left: lineLeft,
                right: lineRight,
                width: lineTotalW,
                centerY: lineCenterY,
                lineIndex: lIdx
            });
        });

        // 6. Apply whole-chunk transform (Grow / Tilt / Fade / Blur) centered at caption block
        ctx.save();
        ctx.globalAlpha = chunkAnim.chunkAlpha;
        if (chunkAnim.textBlurPx > 0.2 && 'filter' in ctx) {
            ctx.filter = 'blur(' + chunkAnim.textBlurPx.toFixed(1) + 'px)';
        }
        ctx.translate(posX, blockCenterY);
        ctx.rotate(chunkAnim.chunkRotRad);
        ctx.scale(chunkAnim.chunkScale, chunkAnim.chunkScale);
        ctx.translate(-posX, -blockCenterY);

        // Draw Overall Phrase Background Box (per line)
        var boxPadX = Math.max(30, Math.round(fontSize * 0.45) + (params.box_offset || 20));
        var boxPadY = Math.max(16, Math.round(fontSize * 0.22) + (params.box_offset_y || 14));
        var isChunkKeyword = params.is_all_green ? false : !!(chunk.important || words.some(function (w) { return !!w.important; }));

        if (params.box) {
            ctx.save();
            ctx.globalAlpha *= (params.box_opacity || 0.95);
            var normBaseHex = String(params.normal_box_colour || params.box_colour || '#0E6640').trim();
            var isClassicEmerald = normBaseHex.toUpperCase() === '#0E6640';
            var karaokeContainerCol = isClassicEmerald ? '#063B23' : shadeRgb(hexToRgbTuple(normBaseHex, '#0E6640'), 0.52);
            var containerBgCol = (effectiveMode === 'karaoke-box' && !isChunkKeyword) ? karaokeContainerCol : (isChunkKeyword ? (params.keyword_box_colour || '#FD7D00') : normBaseHex);

            lineLayouts.forEach(function (ll) {
                var boxX = ll.left - boxPadX;
                var boxY = ll.centerY - (lineHeight / 2) - boxPadY;
                var boxW = ll.width + (boxPadX * 2);
                var boxH = lineHeight + (boxPadY * 2);
                var phraseRadius = (shapeStyle === 'curvy-pill' || shapeStyle === '3d-glassy') ? Math.min(boxH / 2, 30) : (params.box_corner_radius || 16);

                if (shapeStyle === '3d-glassy') {
                    draw3DGlassyBox(ctx, boxX, boxY, boxW, boxH, phraseRadius, isChunkKeyword, {
                        isAnimated: isChunkKeyword && params.keyword_glow,
                        glowEnabled: params.keyword_glow,
                        glowPulse: chunkAnim.glowPulse,
                        sweepProgress: chunkAnim.sweepProgress,
                        baseColor: containerBgCol,
                        keywordColor: params.keyword_box_colour || '#FD7D00'
                    });
                } else if (params.box_fill_type === 'gradient') {
                    var rad = (params.box_gradient_angle || 0) * Math.PI / 180;
                    var grad = ctx.createLinearGradient(boxX, boxY, boxX + Math.cos(rad) * boxW, boxY + Math.sin(rad) * boxH);
                    grad.addColorStop(0, params.box_gradient_colour_1);
                    grad.addColorStop(1, params.box_gradient_colour_2);
                    ctx.fillStyle = grad;
                    roundedRect(ctx, boxX, boxY, boxW, boxH, phraseRadius, true, false);
                } else {
                    ctx.fillStyle = containerBgCol;
                    roundedRect(ctx, boxX, boxY, boxW, boxH, phraseRadius, true, false);
                }
            });

            ctx.restore();
        }

        // 7. Draw Active Highlight Boxes behind active words (Karaoke Box / Box Follow with smooth glide & shape wiggle)
        var activeWordObj = words[activeWordIdx] || words[0];
        var isWholeChunkCompound = Boolean(chunk && chunk.isAtomicCompound);
        var isKeywordActive = params.is_all_green ? false : !!(activeWordObj && activeWordObj.important);
        var activeKeywordGroupIndices = [];

        if (isWholeChunkCompound) {
            for (var aci = 0; aci < words.length; aci++) {
                activeKeywordGroupIndices.push(aci);
            }
        } else if (isKeywordActive) {
            var startGrp = activeWordIdx;
            while (startGrp > 0 && words[startGrp - 1].important) {
                startGrp--;
            }
            var endGrp = activeWordIdx;
            while (endGrp < words.length - 1 && words[endGrp + 1].important) {
                endGrp++;
            }
            for (var k = startGrp; k <= endGrp; k++) {
                activeKeywordGroupIndices.push(k);
            }
        }

        if (effectiveMode === 'karaoke-box') {
            var useCustomAnimBox = !isKeywordActive && !!params.animation_box;
            var kPadX = useCustomAnimBox
                ? Math.max(20, Math.round(fontSize * 0.25) + (params.animation_box_size || 5))
                : Math.max(28, Math.round(fontSize * 0.42));
            var kPadY = useCustomAnimBox
                ? Math.max(10, Math.round((params.animation_box_size_y || 30) * 0.45))
                : Math.max(12, Math.round(fontSize * 0.18));
            var kRadius = (shapeStyle === 'curvy-pill' || shapeStyle === '3d-glassy')
                ? Math.min((lineHeight + kPadY * 2) / 2, 26)
                : (useCustomAnimBox ? (params.animation_box_corner_radius || 16) : (params.box_corner_radius || 12));

            var drawRects = computeWordGroupBoxRects(allPositionedWords, lineLayouts, activeWordIdx, words, params, lineHeight, kPadX, kPadY, isWholeChunkCompound);
            if (useCustomAnimBox && params.animation_box_position_y_offset) {
                drawRects.forEach(function (dr) { dr.y += params.animation_box_position_y_offset; });
            }

            // Ultra-tight 65ms broadcast snap-glide from previous word's pill onto current spoken word (zero perceptual speech lag!)
            var wordEl = animState && typeof animState.wordElapsedSec === 'number' ? animState.wordElapsedSec : 0.25;
            if (!isWholeChunkCompound && animState && typeof animState.prevWordIdx === 'number' && animState.prevWordIdx !== activeWordIdx && wordEl < 0.070 && drawRects.length === 1) {
                var prevRects = computeWordGroupBoxRects(allPositionedWords, lineLayouts, animState.prevWordIdx, words, params, lineHeight, kPadX, kPadY, false);
                if (prevRects.length === 1 && prevRects[0].lineIndex === drawRects[0].lineIndex) {
                    var u = 0.25 + 0.75 * (1 - Math.pow(1 - Math.min(1, Math.max(0, wordEl) / 0.065), 3));
                    drawRects[0].x = prevRects[0].x + (drawRects[0].x - prevRects[0].x) * u;
                    drawRects[0].y = prevRects[0].y + (drawRects[0].y - prevRects[0].y) * u;
                    drawRects[0].w = prevRects[0].w + (drawRects[0].w - prevRects[0].w) * u;
                    drawRects[0].h = prevRects[0].h + (drawRects[0].h - prevRects[0].h) * u;
                }
            }

            var normPillHex = String(params.normal_box_colour || params.box_colour || '#0E6640').trim();
            var liftedPillCol = normPillHex.toUpperCase() === '#0E6640' ? '#16A368' : liftRgb(hexToRgbTuple(normPillHex, '#0E6640'), 0.14);
            var activeNormalColor = useCustomAnimBox
                ? (params.animation_box_colour || '#8B5CF6')
                : (params.box ? liftedPillCol : normPillHex);
            var boxOp = useCustomAnimBox ? (params.animation_box_opacity || 0.95) : (params.box_opacity || 0.95);

            drawRects.forEach(function (dr) {
                var rCx = dr.x + (dr.w / 2);
                var rCy = dr.y + (dr.h / 2);

                ctx.save();
                ctx.globalAlpha *= boxOp;
                ctx.translate(rCx + chunkAnim.boxOffsetX, rCy + chunkAnim.boxOffsetY);
                ctx.rotate(chunkAnim.boxRotRad);
                ctx.scale(chunkAnim.boxScaleX, chunkAnim.boxScaleY);
                ctx.translate(-rCx, -rCy);

                if (shapeStyle === '3d-glassy') {
                    draw3DGlassyBox(ctx, dr.x, dr.y, dr.w, dr.h, kRadius, isKeywordActive, {
                        isAnimated: isKeywordActive && params.keyword_glow,
                        glowEnabled: params.keyword_glow,
                        glowPulse: chunkAnim.glowPulse,
                        sweepProgress: chunkAnim.sweepProgress,
                        baseColor: isKeywordActive ? null : activeNormalColor,
                        keywordColor: params.keyword_box_colour || '#FD7D00',
                        isHighlightedOverlay: !!params.box
                    });
                } else {
                    if (isKeywordActive && params.keyword_glow) {
                        ctx.shadowColor = 'rgba(253, 125, 0, ' + (0.65 + chunkAnim.glowPulse * 0.25).toFixed(2) + ')';
                        ctx.shadowBlur = 24 + chunkAnim.glowPulse * 14;
                    }
                    ctx.fillStyle = isKeywordActive ? (params.keyword_box_colour || '#FD7D00') : activeNormalColor;
                    roundedRect(ctx, dr.x, dr.y, dr.w, dr.h, kRadius, true, false);
                }
                ctx.restore();
            });
        }

        // 8. Draw Words Text (active word inherits matching box shake/pop cleanly around its own anchor)
        allPositionedWords.forEach(function (pw) {
            ctx.save();
            if ('direction' in ctx) ctx.direction = 'ltr';
            ctx.textAlign = 'left';
            ctx.textBaseline = 'alphabetic';
            if ('letterSpacing' in ctx) ctx.letterSpacing = letterSpacingPx + 'px';
            if ('wordSpacing' in ctx) ctx.wordSpacing = wordSpacingPx + 'px';

            var isWordInActiveGroup = (isKeywordActive || isWholeChunkCompound) ? (activeKeywordGroupIndices.indexOf(pw.origIndex) !== -1) : pw.isActive;

            // Word Reveal Animation (fade future words)
            if (params.animation && params.animation_reveal && pw.origIndex > activeWordIdx) {
                ctx.globalAlpha *= (params.animation_reveal_initial_opacity || 0.25);
            }

            var wordCenterY = (typeof pw.lineCenterY === 'number') ? pw.lineCenterY : (posY + (params.box_position_y_offset || 0));
            if (isWordInActiveGroup) {
                var wCx = pw.x + (pw.width / 2);
                ctx.translate(wCx + chunkAnim.boxOffsetX * 0.85, wordCenterY + chunkAnim.boxOffsetY * 0.85);
                ctx.rotate(chunkAnim.boxRotRad * 0.65);
                var popScaleWord = (params.animation && params.animation_pop) ? 1.07 : 1.0;
                ctx.scale(chunkAnim.boxScaleX * popScaleWord, chunkAnim.boxScaleY * popScaleWord);
                ctx.translate(-wCx, -wordCenterY);
            }

            var currentWeight = (isWordInActiveGroup && (effectiveMode === 'karaoke-box' || (params.animation && params.animation_bold))) ? '900 ' : (fontWeight + ' ');
            ctx.font = fontStyle + currentWeight + fontSize + 'px "' + pw.font + '", sans-serif';

            // Text Color - crisp white contrast in moving karaoke-box mode so inactive words stay pure white over video
            var textColor = params.normal_font_colour || params.font_colour || '#FFFFFF';
            if (params.box) {
                textColor = (pw.important && !params.is_all_green) ? (params.keyword_font_colour || '#FFFFFF') : (params.normal_font_colour || params.font_colour || '#FFFFFF');
            } else if (effectiveMode === 'karaoke-box') {
                if (isWordInActiveGroup) {
                    textColor = (pw.important && !params.is_all_green) ? (params.keyword_font_colour || '#FFFFFF') : (params.normal_font_colour || params.font_colour || '#FFFFFF');
                } else {
                    textColor = params.normal_font_colour || params.font_colour || '#FFFFFF';
                }
            } else {
                if (isWordInActiveGroup) {
                    if (params.animation && params.animation_highlight && params.animation_highlight_colour) {
                        textColor = params.animation_highlight_colour;
                    } else {
                        textColor = (pw.important && !params.is_all_green) ? (params.keyword_font_colour || '#FD7D00') : (params.normal_font_colour || params.font_colour || '#FFFFFF');
                    }
                } else if (pw.important && !params.is_all_green) {
                    textColor = params.keyword_font_colour || '#FD7D00';
                }
            }

            // Drop Shadow
            if (params.shadow) {
                ctx.shadowColor = params.shadow_colour || '#000000';
                var shadowDirRad = (params.shadow_direction || 135) * Math.PI / 180;
                var shadowDist = params.shadow_offset || 4;
                ctx.shadowOffsetX = Math.cos(shadowDirRad) * shadowDist;
                ctx.shadowOffsetY = Math.sin(shadowDirRad) * shadowDist;
                ctx.shadowBlur = params.shadow_blur || 10;
            } else if (shapeStyle === '3d-glassy' && isWordInActiveGroup) {
                ctx.shadowColor = 'rgba(0, 0, 0, 0.65)';
                ctx.shadowOffsetX = 0;
                ctx.shadowOffsetY = 2;
                ctx.shadowBlur = 4;
            }

            // Glow Animation
            if (params.animation && params.animation_glow && pw.isActive) {
                ctx.shadowColor = params.animation_glow_colour || '#00E5FF';
                ctx.shadowBlur = 24;
                ctx.shadowOffsetX = 0;
                ctx.shadowOffsetY = 0;
            }

            var textDrawY = wordCenterY + (fontSize * 0.35);

            // Outline / Stroke
            if (params.outline || (params.animation && params.animation_stroke_highlight && isWordInActiveGroup)) {
                ctx.strokeStyle = (params.animation && params.animation_stroke_highlight && isWordInActiveGroup)
                    ? (params.animation_stroke_highlight_colour || '#000000')
                    : (params.outline_colour || '#000000');
                ctx.lineWidth = params.outline_width || 6;
                ctx.lineJoin = 'round';
                ctx.strokeText(pw.text, pw.x, textDrawY);
            }

            // Text Fill
            ctx.fillStyle = textColor;
            ctx.fillText(pw.text, pw.x, textDrawY);

            // Underline Animation
            if (params.animation && params.animation_underline && pw.isActive) {
                ctx.strokeStyle = params.animation_underline_colour || '#FD7D00';
                ctx.lineWidth = params.animation_underline_thickness || 5;
                ctx.beginPath();
                var underlineY = wordCenterY + (fontSize * 0.45);
                ctx.moveTo(pw.x, underlineY);
                ctx.lineTo(pw.x + pw.width, underlineY);
                ctx.stroke();
            }

            ctx.restore();
        });

        ctx.restore();
    }

    // ── 6. Transcript Word Editor ──
    function renderTranscriptEditor() {
        var container = document.getElementById('captions-graphics-review-transcript-text') || document.getElementById('captions-editor-transcript-container');
        if (!container) return;

        // Ensure review panel toggle is visible
        var toggle = document.getElementById('captions-graphics-review-transcript-toggle');
        if (toggle) {
            toggle.classList.remove('hidden');
        }
        var panel = document.getElementById('captions-graphics-review-transcript-container');
        if (panel) {
            panel.classList.remove('hidden');
        }

        var chunks = window.g_captions_styled.editedCaptions.chunks || [];
        if (chunks.length === 0) {
            container.innerHTML = '<div class="text-xs text-gray-400 p-4 text-center">لا توجد نصوص بعد. قم بتفريغ الفيديو أولاً من تاب الذكاء الاصطناعي أو تاب سوبر anyheroespro.</div>';
            return;
        }

        var fontSizeVal = $('#range-transcript-editor-text-size').val() || '100';
        container.style.fontSize = fontSizeVal + '%';

        var showTimestamps = $('#showTranscriptTimestamps').length === 0 || $('#showTranscriptTimestamps').is(':checked');

        var renderParams = getCaptionRenderParams();
        var baseDir = renderParams.text_direction || 'rtl';
        if (renderParams.language_mode === 'ar') {
            baseDir = 'rtl';
        } else if (renderParams.language_mode === 'en') {
            baseDir = 'ltr';
        }

        // Update Sample Text
        var sampleEl = document.getElementById('captions-graphics-review-transcript-text-sample-text');
        if (sampleEl) {
            var fullSample = chunks.slice(0, 5).map(function (c) { return c.text; }).join(' ');
            sampleEl.textContent = fullSample + (chunks.length > 5 ? ' ...' : '');
            sampleEl.setAttribute('dir', baseDir);
        }

        var html = '';
        chunks.forEach(function (chunk, cIdx) {
            var isFocusedChunk = (cIdx === window.g_captions_styled.focusedCaptionChunkIndex);
            var chunkBorder = isFocusedChunk ? 'is-focused-chunk border-blue-500/80' : 'border-shorts-500 bg-shorts-600/50';

            var chunkDir = baseDir;
            if (chunkDir === 'auto') {
                var hasAr = (chunk.words || []).some(function (w) { return isArabicToken(w.text); }) || isArabicToken(chunk.text);
                chunkDir = hasAr ? 'rtl' : 'ltr';
            }

            html += '<div class="caption-chunk-row mb-2 p-2 rounded-lg border ' + chunkBorder + ' transition-all" data-chunk-index="' + cIdx + '">';
            html += '  <div class="caption-chunk-meta flex items-center justify-between mb-1.5 text-[10px] text-gray-400 select-none">';
            html += '    <div class="flex items-center gap-2">';
            html += '      <span class="ah-chunk-idx font-mono font-bold">#' + (cIdx + 1) + '</span>';
            html += '      <span class="caption-timestamp-span' + (showTimestamps ? '' : ' hidden') + '">⏱️ ' + formatSeconds(chunk.start) + ' ➔ ' + formatSeconds(chunk.end) + '</span>';
            html += '    </div>';
            html += '    <div class="flex items-center gap-1.5">';
            html += '      <button class="btn-edit-chunk-text text-gray-400 hover:text-blue-400 p-0.5 rounded transition-all cursor-pointer" data-chunk-index="' + cIdx + '" title="تعديل نص السطر بالكامل">✏️ تعديل السطر</button>';
            html += '      <button class="btn-delete-chunk text-gray-400 hover:text-red-400 p-0.5 rounded transition-all cursor-pointer" data-chunk-index="' + cIdx + '" title="حذف هذا السطر">🗑️</button>';
            html += '    </div>';
            html += '  </div>';
            html += '  <div class="caption-chunk-words flex flex-wrap gap-1.5 items-center" dir="' + chunkDir + '">';

            if (chunk.words && chunk.words.length > 0) {
                chunk.words.forEach(function (w, wIdx) {
                    var isFocusedWord = isFocusedChunk && (wIdx === window.g_captions_styled.focusedCaptionWordIndex);
                    var wordBg = isFocusedWord ? 'is-focused-word text-white font-bold' : (w.important ? 'is-keyword-word bg-amber-600/40 text-amber-200 border border-amber-500/60' : 'bg-shorts-500 text-gray-200 hover:bg-shorts-400');
                    var starColor = w.important ? 'is-starred text-amber-400 font-bold' : 'text-gray-500 hover:text-amber-300';

                    html += '<div class="caption-word-pill inline-flex items-center rounded bg-shorts-700/80 border border-shorts-500/50 overflow-hidden shadow-sm">';
                    html += '  <span class="caption-word-badge px-2 py-0.5 text-xs select-none transition-all ' + wordBg + '" data-chunk-index="' + cIdx + '" data-word-index="' + wIdx + '" contenteditable="true" dir="auto" style="unicode-bidi: isolate;" title="اضغط للمعاينة أو عدّل النص مباشرة">' + escapeHtml(w.text) + '</span>';
                    html += '  <button class="caption-star-btn px-1 py-0.5 text-[11px] ' + starColor + ' hover:bg-shorts-600 transition-colors" data-chunk-index="' + cIdx + '" data-word-index="' + wIdx + '" title="' + (w.important ? 'إلغاء تمييز ككلمة مفتاحية' : 'تمييز ككلمة مفتاحية ⭐') + '">★</button>';
                    html += '  <button class="caption-delete-word-btn px-1.5 py-0.5 text-[10px] text-gray-400 hover:text-red-400 hover:bg-red-950/50 transition-colors" data-chunk-index="' + cIdx + '" data-word-index="' + wIdx + '" title="حذف هذه الكلمة نهائياً">✕</button>';
                    html += '</div>';

                    // Split Button between words (except last word)
                    if (wIdx < chunk.words.length - 1) {
                        html += '<button class="caption-split-btn px-1 py-0.5 text-[10px] rounded bg-shorts-600 text-gray-400 hover:text-white" data-chunk-index="' + cIdx + '" data-word-index="' + wIdx + '" title="فصل السطر من هنا">/</button>';
                    }
                });
            } else {
                html += '<span class="text-xs text-gray-300" dir="' + chunkDir + '" style="unicode-bidi: isolate;">' + escapeHtml(chunk.text) + '</span>';
            }

            html += '  </div>';
            html += '</div>';
        });

        container.innerHTML = html;

        // Word Click (Seek/Preview) & Edit
        $(container).find('.caption-word-badge').off('click blur keydown').on('click', function (e) {
            var cIdx = parseInt($(this).data('chunk-index'), 10);
            var wIdx = parseInt($(this).data('word-index'), 10);
            window.g_captions_styled.focusedCaptionChunkIndex = cIdx;
            window.g_captions_styled.focusedCaptionWordIndex = wIdx;

            // Sync progress slider
            var totalChunks = (window.g_captions_styled.editedCaptions.chunks || []).length;
            if (totalChunks > 0) {
                $('#range-captions-preview-transcript-progress').val(cIdx);
            }

            renderCaptionsPreview(cIdx, wIdx);
            triggerPreviewShapePulse(cIdx, wIdx);
            renderTranscriptEditor();
        }).on('blur', function () {
            var cIdx = parseInt($(this).data('chunk-index'), 10);
            var wIdx = parseInt($(this).data('word-index'), 10);
            var newText = $(this).text().trim();
            var chunk = window.g_captions_styled.editedCaptions.chunks[cIdx];
            if (!chunk || !chunk.words) return;

            // Requirement 2 Fix: If user cleared word text (empty), delete the word completely!
            // This prevents an empty green ghost shape on canvas.
            if (newText === '') {
                chunk.words.splice(wIdx, 1);
                if (chunk.words.length === 0) {
                    window.g_captions_styled.editedCaptions.chunks.splice(cIdx, 1);
                } else {
                    chunk.text = chunk.words.map(function (w) { return w.text; }).join(' ');
                    chunk.start = chunk.words[0].start;
                    chunk.end = chunk.words[chunk.words.length - 1].end;
                }
                window.g_captions_styled.pushHistory();
                var safeCIdx = Math.max(0, Math.min(cIdx, window.g_captions_styled.editedCaptions.chunks.length - 1));
                renderCaptionsPreview(safeCIdx, 0);
                renderTranscriptEditor();
                return;
            }

            var origW = chunk.words[wIdx];
            if (origW && origW.text !== newText) {
                var subTokens = parseTokensFromCaptionText(newText, origW.start, origW.end, origW.important);
                var weldedSub = weldCaptionTokens(subTokens);
                if (weldedSub.length <= 1) {
                    origW.text = weldedSub.length === 1 ? weldedSub[0].text : newText;
                    origW.important = weldedSub.length === 1 ? weldedSub[0].important : origW.important;
                } else {
                    chunk.words.splice.apply(chunk.words, [wIdx, 1].concat(weldedSub));
                }
                chunk.text = chunk.words.map(function (w) { return w.text; }).join(' ');

                // Re-enforce keyword isolation if in orange keyword mode
                var params = getCaptionRenderParams();
                if (!params.is_all_green) {
                    window.g_captions_styled.editedCaptions.chunks = ensureKeywordIsolationOnChunks(window.g_captions_styled.editedCaptions.chunks, params);
                }
                window.g_captions_styled.pushHistory();
                renderCaptionsPreview(cIdx, 0);
                renderTranscriptEditor();
            }
        });

        // Delete Single Word Button (✕) — Requirement 2
        $(container).find('.caption-delete-word-btn').off('click').on('click', function (e) {
            e.stopPropagation();
            var cIdx = parseInt($(this).data('chunk-index'), 10);
            var wIdx = parseInt($(this).data('word-index'), 10);
            var chunk = window.g_captions_styled.editedCaptions.chunks[cIdx];
            if (chunk && chunk.words && chunk.words[wIdx]) {
                chunk.words.splice(wIdx, 1);
                if (chunk.words.length === 0) {
                    window.g_captions_styled.editedCaptions.chunks.splice(cIdx, 1);
                } else {
                    chunk.text = chunk.words.map(function (w) { return w.text; }).join(' ');
                    chunk.start = chunk.words[0].start;
                    chunk.end = chunk.words[chunk.words.length - 1].end;
                }
                window.g_captions_styled.pushHistory();
                var safeCIdx = Math.max(0, Math.min(cIdx, window.g_captions_styled.editedCaptions.chunks.length - 1));
                renderCaptionsPreview(safeCIdx, 0);
                renderTranscriptEditor();
            }
        });

        // Edit Chunk Text Prompt (✏️)
        $(container).find('.btn-edit-chunk-text').off('click').on('click', function (e) {
            e.stopPropagation();
            var cIdx = parseInt($(this).data('chunk-index'), 10);
            var chunk = window.g_captions_styled.editedCaptions.chunks[cIdx];
            if (!chunk) return;
            var currentText = chunk.words ? chunk.words.map(function (w) { return w.text; }).join(' ') : (chunk.text || '');
            var editedText = prompt('تعديل نص السطر (سطر رقم ' + (cIdx + 1) + '):', currentText);
            if (editedText === null) return;
            editedText = editedText.trim();
            if (!editedText) {
                window.g_captions_styled.editedCaptions.chunks.splice(cIdx, 1);
            } else {
                var lineTokens = parseTokensFromCaptionText(editedText, chunk.start, chunk.end, !!chunk.important);
                var weldedLine = weldCaptionTokens(lineTokens);
                chunk.words = weldedLine;
                chunk.text = weldedLine.map(function (w) { return w.text; }).join(' ');
                var params = getCaptionRenderParams();
                if (!params.is_all_green) {
                    window.g_captions_styled.editedCaptions.chunks = ensureKeywordIsolationOnChunks(window.g_captions_styled.editedCaptions.chunks, params);
                }
            }
            window.g_captions_styled.pushHistory();
            var safeCIdx = Math.max(0, Math.min(cIdx, window.g_captions_styled.editedCaptions.chunks.length - 1));
            renderCaptionsPreview(safeCIdx, 0);
            renderTranscriptEditor();
        });

        // Toggle Keyword (Star) — Enforces Keyword Isolation & Bidirectional anyheroespro Master Choreography Sync
        $(container).find('.caption-star-btn').off('click').on('click', function (e) {
            e.stopPropagation();
            var cIdx = parseInt($(this).data('chunk-index'), 10);
            var wIdx = parseInt($(this).data('word-index'), 10);
            var chunk = window.g_captions_styled.editedCaptions.chunks[cIdx];
            if (chunk && chunk.words && chunk.words[wIdx]) {
                chunk.words[wIdx].important = !chunk.words[wIdx].important;
                chunk.important = chunk.words.some(function (w) { return !!w.important; });
                var params = getCaptionRenderParams();
                if (!params.is_all_green) {
                    window.g_captions_styled.editedCaptions.chunks = ensureKeywordIsolationOnChunks(window.g_captions_styled.editedCaptions.chunks, params);
                }
                syncAddCaptionsChoreographyBackToMaster();
                window.g_captions_styled.pushHistory();
                renderCaptionsPreview(cIdx, 0);
                renderTranscriptEditor();
            }
        });

        // Split Chunk Button (/)
        $(container).find('.caption-split-btn').off('click').on('click', function (e) {
            e.stopPropagation();
            var cIdx = parseInt($(this).data('chunk-index'), 10);
            var wIdx = parseInt($(this).data('word-index'), 10);
            var chunk = window.g_captions_styled.editedCaptions.chunks[cIdx];
            if (chunk && chunk.words && wIdx < chunk.words.length - 1) {
                var firstWords = chunk.words.slice(0, wIdx + 1);
                var secondWords = chunk.words.slice(wIdx + 1);

                var newChunk1 = {
                    text: firstWords.map(function (item) { return item.text; }).join(' '),
                    start: firstWords[0].start,
                    end: firstWords[firstWords.length - 1].end,
                    words: firstWords,
                    important: firstWords.some(function (item) { return !!item.important; })
                };
                var newChunk2 = {
                    text: secondWords.map(function (item) { return item.text; }).join(' '),
                    start: secondWords[0].start,
                    end: secondWords[secondWords.length - 1].end,
                    words: secondWords,
                    important: secondWords.some(function (item) { return !!item.important; })
                };

                window.g_captions_styled.editedCaptions.chunks.splice(cIdx, 1, newChunk1, newChunk2);
                window.g_captions_styled.pushHistory();
                renderCaptionsPreview(cIdx, 0);
                renderTranscriptEditor();
            }
        });

        // Delete Chunk Button (🗑️)
        $(container).find('.btn-delete-chunk').off('click').on('click', function (e) {
            e.stopPropagation();
            var cIdx = parseInt($(this).data('chunk-index'), 10);
            if (window.g_captions_styled.editedCaptions.chunks.length > 0) {
                window.g_captions_styled.editedCaptions.chunks.splice(cIdx, 1);
                window.g_captions_styled.pushHistory();
                var newIdx = Math.max(0, Math.min(cIdx, window.g_captions_styled.editedCaptions.chunks.length - 1));
                renderCaptionsPreview(newIdx, 0);
                renderTranscriptEditor();
            }
        });
    }

    // ── 7. Preset System (100% Isolated Atomic Reset + Cohesive Sync) ──
    var PICKR_KEY_MAP = {
        'colour_captions_graphics_font_colour': 'font_colour',
        'colour_captions_graphics_font_gradient_colour_1': 'font_gradient_1',
        'colour_captions_graphics_font_gradient_colour_2': 'font_gradient_2',
        'colour_captions_graphics_outline_colour': 'outline_colour',
        'colour_captions_graphics_box_colour': 'box_colour',
        'colour_captions_graphics_box_gradient_colour_1': 'box_gradient_1',
        'colour_captions_graphics_box_gradient_colour_2': 'box_gradient_2',
        'colour_captions_graphics_shadow_colour': 'shadow_colour',
        'colour_captions_graphics_animation_highlight_colour_1': 'anim_highlight',
        'colour_captions_graphics_animation_box_colour': 'anim_box',
        'colour_captions_graphics_animation_glow_colour': 'anim_glow',
        'colour_captions_graphics_animation_stroke_highlight_colour': 'anim_stroke_highlight',
        'colour_captions_graphics_animation_underline_colour': 'anim_underline'
    };

    var FEATURE_ACCORDION_PANELS = {
        '#checkbox-captions-graphics-profanity': '#graphics-profanity-advanced',
        '#checkbox-captions-graphics-outline': '#outline-advanced',
        '#checkbox-captions-graphics-box': '#box-advanced',
        '#checkbox-captions-graphics-shadow': '#shadow-advanced',
        '#checkbox-captions-graphics-emojis': '#emojis-advanced',
        '#checkbox-captions-graphics-wiggle': '#captions-graphics-wiggle-advanced',
        '#checkbox-captions-graphics-tilt': '#captions-graphics-tilt-advanced',
        '#checkbox-captions-graphics-animation': '#animation-advanced',
        '#checkbox-captions-graphics-multiline': '#multiline-advanced',
        '#checkbox-captions-graphics-line-breaks': '#line-breaks-advanced',
        '#checkbox-captions-graphics-timing': '#timing-advanced',
        '#checkbox-captions-graphics-formatting': '#formatting-advanced',
        '#checkbox-captions-graphics-animation-reveal': '#animation-reveal-advanced',
        '#checkbox-captions-graphics-animation-highlight': '#animation-highlight-advanced',
        '#checkbox-captions-graphics-animation-glow': '#animation-glow-advanced',
        '#checkbox-captions-graphics-animation-stroke-highlight': '#animation-highlight-stroke-advanced',
        '#checkbox-captions-graphics-animation-underline': '#animation-underline-advanced',
        '#checkbox-captions-graphics-animation-box': '#animation-box-advanced',
        '#checkbox-captions-graphics-animation-fade-with-audio': '#animation-fade-with-audio-advanced'
    };

    function syncAllCaptionAccordionPanels() {
        Object.keys(FEATURE_ACCORDION_PANELS).forEach(function (cbSel) {
            var panelSel = FEATURE_ACCORDION_PANELS[cbSel];
            $(panelSel).toggleClass('hidden', !$(cbSel).is(':checked'));
        });
        var isOrangeMode = $('#radio-captions-keyword-orange').is(':checked');
        $('#edit-transcript-emphasize-words, #checkbox-captions-graphics-emphasize').prop('checked', isOrangeMode);
        $('#edit-transcript-emphasize-words-advanced, #emphasize-advanced').toggleClass('hidden', !isOrangeMode);
        if (!isOrangeMode) {
            $('#container-keyword-box-styling').css({ opacity: '0.45', pointerEvents: 'none' });
        } else {
            $('#container-keyword-box-styling').css({ opacity: '1.0', pointerEvents: 'auto' });
        }
    }

    function applySinglePresetEntrySilent(key, val) {
        if (PICKR_KEY_MAP.hasOwnProperty(key)) {
            var pk = PICKR_KEY_MAP[key];
            if (window.caption_pickrs && window.caption_pickrs[pk] && typeof window.caption_pickrs[pk].setColor === 'function') {
                window.caption_pickrs[pk].setColor(val, true);
            }
            if (key === 'colour_captions_graphics_outline_colour') {
                $('#ah-cs-outline-color').val(val);
            } else if (key === 'colour_captions_graphics_shadow_colour') {
                $('#ah-cs-shadow-color').val(val);
            }
            return;
        }
        var $elem = $(key);
        if ($elem.length === 0) return;
        var rawEl = $elem[0];
        var inputType = String((rawEl && rawEl.type) || '').toLowerCase();
        if (inputType === 'checkbox' || inputType === 'radio' || $elem.is(':checkbox')) {
            if (inputType === 'radio' && !val) {
                $elem.prop('checked', false);
            } else {
                $elem.prop('checked', !!val);
            }
        } else {
            $elem.val(val);
            if (key.indexOf('#range-') === 0) {
                var lblSel = key.replace('#range-', '#value-');
                $(lblSel).val(val).text(val);
            }
        }
    }

    function buildCurrentPresetSettingsSnapshot() {
        var snap = {};
        Object.keys(PRESET_BASELINE_DEFAULTS).forEach(function (key) {
            if (PICKR_KEY_MAP.hasOwnProperty(key)) {
                var pk = PICKR_KEY_MAP[key];
                if (window.caption_pickrs && window.caption_pickrs[pk]) {
                    try {
                        snap[key] = window.caption_pickrs[pk].getColor().toHEXA().toString();
                    } catch (_) {
                        snap[key] = PRESET_BASELINE_DEFAULTS[key];
                    }
                } else {
                    snap[key] = PRESET_BASELINE_DEFAULTS[key];
                }
                return;
            }
            var $elem = $(key);
            if ($elem.length === 0) return;
            var rawEl = $elem[0];
            var inputType = String((rawEl && rawEl.type) || '').toLowerCase();
            if (inputType === 'checkbox' || inputType === 'radio' || $elem.is(':checkbox')) {
                snap[key] = !!$elem.prop('checked');
            } else {
                snap[key] = $elem.val();
            }
        });
        return snap;
    }

    function syncActivePresetButtonsUI(activeName) {
        _activeCaptionPresetName = activeName || '';
        var container = document.getElementById('container-caption-graphics-presets');
        if (!container) return;
        var buttons = container.querySelectorAll ? container.querySelectorAll('.caption-preset-btn') : [];
        for (var i = 0; i < buttons.length; i++) {
            var btn = buttons[i];
            var isMatch = Boolean(activeName) && btn.getAttribute('data-preset') === activeName;
            btn.setAttribute('aria-pressed', isMatch ? 'true' : 'false');
            if (btn.classList) btn.classList.toggle('is-active-preset', isMatch);
        }
    }

    function applyCaptionPreset(presetName) {
        var preset = window.caption_presets.find(function (p) { return p.name === presetName; });
        if (!preset || !preset.settings) return;

        var prevParams = getCaptionRenderParams();
        var merged = {};
        Object.keys(PRESET_BASELINE_DEFAULTS).forEach(function (k) {
            merged[k] = PRESET_BASELINE_DEFAULTS[k];
        });
        var s = preset.settings;
        for (var key in s) {
            if (s.hasOwnProperty(key)) {
                merged[key] = s[key];
            }
        }

        // Guarantee 100% color & radio harmony even for partial or custom presets
        if (s.hasOwnProperty('colour_captions_graphics_font_colour') && !s.hasOwnProperty('#input-captions-normal-font-colour')) {
            merged['#input-captions-normal-font-colour'] = s['colour_captions_graphics_font_colour'];
        }
        if (s.hasOwnProperty('#input-captions-normal-font-colour') && !s.hasOwnProperty('colour_captions_graphics_font_colour')) {
            merged['colour_captions_graphics_font_colour'] = s['#input-captions-normal-font-colour'];
        }
        if (s.hasOwnProperty('colour_captions_graphics_box_colour') && !s.hasOwnProperty('#input-captions-normal-box-colour')) {
            merged['#input-captions-normal-box-colour'] = s['colour_captions_graphics_box_colour'];
        }
        if (s.hasOwnProperty('#input-captions-normal-box-colour') && !s.hasOwnProperty('colour_captions_graphics_box_colour')) {
            merged['colour_captions_graphics_box_colour'] = s['#input-captions-normal-box-colour'];
        }
        if (s.hasOwnProperty('colour_captions_graphics_outline_colour') && !s.hasOwnProperty('#ah-cs-outline-color')) {
            merged['#ah-cs-outline-color'] = s['colour_captions_graphics_outline_colour'];
        }
        if (s.hasOwnProperty('colour_captions_graphics_shadow_colour') && !s.hasOwnProperty('#ah-cs-shadow-color')) {
            merged['#ah-cs-shadow-color'] = s['colour_captions_graphics_shadow_colour'];
        }
        if (merged['#radio-captions-keyword-orange']) {
            merged['#radio-captions-keyword-green'] = false;
        } else {
            merged['#radio-captions-keyword-orange'] = false;
            merged['#radio-captions-keyword-green'] = true;
        }

        _isApplyingPresetBatch = true;
        try {
            Object.keys(merged).forEach(function (mKey) {
                applySinglePresetEntrySilent(mKey, merged[mKey]);
            });
            syncAllCaptionAccordionPanels();
            syncActivePresetButtonsUI(presetName);
        } finally {
            _isApplyingPresetBatch = false;
        }

        var nextParams = getCaptionRenderParams();
        var needsRepartition = (
            prevParams.max_words_per_line !== nextParams.max_words_per_line ||
            prevParams.max_chars_per_line !== nextParams.max_chars_per_line ||
            prevParams.is_all_green !== nextParams.is_all_green ||
            prevParams.line_breaks !== nextParams.line_breaks
        );

        if (needsRepartition && window.g_captions_styled && window.g_captions_styled.editedCaptions && Array.isArray(window.g_captions_styled.editedCaptions.chunks) && window.g_captions_styled.editedCaptions.chunks.length > 0) {
            repartitionEditedChunks(nextParams);
        } else {
            renderCaptionsPreview();
        }
        scheduleSaveAddCaptionsSettings();

        try {
            document.dispatchEvent(new CustomEvent('anyheroes:preset-applied', {
                detail: { presetName: presetName, params: nextParams }
            }));
        } catch (_) {}

        console.log('[Preset Applied]', presetName);
    }

    function renderPresetButtons() {
        var container = document.getElementById('container-caption-graphics-presets');
        if (!container) return;

        var html = '';
        window.caption_presets.forEach(function (p) {
            var isActive = Boolean(_activeCaptionPresetName) && p.name === _activeCaptionPresetName;
            html += '<button type="button" aria-pressed="' + (isActive ? 'true' : 'false') + '" class="caption-preset-btn' + (isActive ? ' is-active-preset' : '') + ' bg-shorts-500 hover:bg-shorts-400 active:bg-shorts-600 border-shorts-400 border rounded-lg px-3 py-1.5 text-xs text-white font-medium mr-2 mb-2 transition-all flex items-center gap-1.5" data-preset="' + escapeHtml(p.name) + '">';
            html += '<span>🎨</span> <span>' + escapeHtml(p.name) + '</span>';
            html += '</button>';
        });

        container.innerHTML = html;

        $(container).find('.caption-preset-btn').off('click').on('click', function () {
            var name = $(this).data('preset');
            applyCaptionPreset(name);
        });
    }

    // ── 8. Pickr Color Pickers Initializer ──
    function initPickrs() {
        if (typeof Pickr === 'undefined') return;

        var swatches = [
            '#FFFFFF', '#000000', '#FFD600', '#FFB800', '#FD7D00',
            '#00E5FF', '#8B5CF6', '#10B981', '#EF4444', '#0E6640'
        ];

        function createPicker(selector, defaultColor, keyName) {
            var actualSel = selector;
            var el = document.querySelector(selector);
            if (!el && /-trigger$/.test(selector)) {
                actualSel = selector.replace(/-trigger$/, '');
                el = document.querySelector(actualSel);
            }
            if (!el) return;
            try {
                var pickr = Pickr.create({
                    el: el,
                    theme: 'classic',
                    default: defaultColor,
                    swatches: swatches,
                    components: {
                        preview: true,
                        opacity: true,
                        hue: true,
                        interaction: {
                            hex: true,
                            rgba: true,
                            input: true,
                            save: true
                        }
                    }
                });

                pickr.on('change', function (color) {
                    var hex = color.toHEXA().toString();
                    $(actualSel).css('background-color', hex);
                    renderCaptionsPreview();
                });

                pickr.on('save', function (color) {
                    pickr.hide();
                    renderCaptionsPreview();
                });

                window.caption_pickrs[keyName] = pickr;
                $(actualSel).css('background-color', defaultColor);
            } catch (err) {
                console.error('[Pickr Error]', actualSel, err);
            }
        }

        createPicker('#colour-captions-graphics-font-colour-trigger', '#FFFFFF', 'font_colour');
        createPicker('#colour-captions-graphics-font-gradient-colour-1-trigger', '#FFFFFF', 'font_gradient_1');
        createPicker('#colour-captions-graphics-font-gradient-colour-2-trigger', '#FD7D00', 'font_gradient_2');
        createPicker('#colour-captions-graphics-outline-colour-trigger', '#000000', 'outline_colour');
        createPicker('#colour-captions-graphics-box-colour-trigger', '#0E6640', 'box_colour');
        createPicker('#colour-captions-graphics-box-gradient-colour-1-trigger', '#0E6640', 'box_gradient_1');
        createPicker('#colour-captions-graphics-box-gradient-colour-2-trigger', '#053320', 'box_gradient_2');
        createPicker('#colour-captions-graphics-shadow-colour-trigger', '#000000', 'shadow_colour');
        createPicker('#colour-captions-graphics-animation-highlight-colour-1-trigger', '#FFD600', 'anim_highlight');
        createPicker('#colour-captions-graphics-animation-box-colour-trigger', '#8B5CF6', 'anim_box');
        createPicker('#colour-captions-graphics-animation-glow-colour-trigger', '#00E5FF', 'anim_glow');
        createPicker('#colour-captions-graphics-animation-stroke-highlight-colour-trigger', '#000000', 'anim_stroke_highlight');
        createPicker('#colour-captions-graphics-animation-underline-colour-trigger', '#FD7D00', 'anim_underline');
    }

    // ── 9. Direct Connection to anyheroespro AI / SUPER anyheroespro Post-Montage / anyheroespro Chat ──
    function resolveLatestCaptionsForAddCaptions() {
        var st = (typeof _state !== 'undefined' && _state) ? _state : ((typeof window !== 'undefined' && window._state) ? window._state : null);
        var shared = (typeof window !== 'undefined' && window.AnyheroesproSharedState) ? window.AnyheroesproSharedState : null;
        var feed = (shared && typeof shared.getLatestFinalCaptions === 'function') ? shared.getLatestFinalCaptions() : null;

        var hasSbFinal = Boolean(st && st.superAnyheroesproFinalCaptionsReady && Array.isArray(st.superAnyheroesproReorderedCaptions) && st.superAnyheroesproReorderedCaptions.length > 0);
        var sbUpdatedAt = (st && Number(st.superAnyheroesproMontageUpdatedAt)) || 0;

        // If anyheroespro Chat ran a montage MORE RECENTLY than SUPER anyheroespro, honor that post-montage feed
        if (feed && feed.sourceKey === 'anyheroespro_chat_montage' && Array.isArray(feed.captions) && feed.captions.length > 0 && (!hasSbFinal || (feed.updatedAt || 0) > sbUpdatedAt)) {
            return {
                captions: feed.captions,
                sourceKey: 'anyheroespro_chat_montage',
                bannerTitle: '💬 متصل بالكابشن النهائي بعد المونتاج (anyheroespro Chat)',
                isPostMontage: true,
                preserveOption5Atomic: true,
                revision: feed.revision || feed.updatedAt || 1
            };
        }

        // Priority 1 (Requirement 2): Post-Montage SUPER anyheroespro final generated & edited captions
        if (hasSbFinal) {
            var liveStudioRev = (typeof window !== 'undefined' && window.AnyheroesproLiveCaptionStudio && typeof window.AnyheroesproLiveCaptionStudio.getState === 'function')
                ? (window.AnyheroesproLiveCaptionStudio.getState().revision || 0)
                : 0;
            return {
                captions: st.superAnyheroesproReorderedCaptions,
                sourceKey: 'super_anyheroespro_montage',
                bannerTitle: '👑 متصل بالكابشن النهائي بعد المونتاج (SUPER anyheroespro)',
                isPostMontage: true,
                preserveOption5Atomic: true,
                revision: (feed && feed.sourceKey === 'super_anyheroespro_montage' ? feed.revision : 0) + liveStudioRev + sbUpdatedAt
            };
        }

        // Priority 2: Latest shared feed from anyheroespro Chat or Super Intelligence - SI
        if (feed && Array.isArray(feed.captions) && feed.captions.length > 0) {
            return {
                captions: feed.captions,
                sourceKey: feed.sourceKey || 'anyheroespro_shared',
                bannerTitle: '✅ متصل بـ ' + (feed.sourceLabelAr || 'تاب الذكاء الاصطناعي'),
                isPostMontage: Boolean(feed.isPostMontage),
                preserveOption5Atomic: feed.captions.some(function (c) { return Boolean(c && c.smartRulesOption5); }),
                revision: feed.revision || feed.updatedAt || 1
            };
        }

        // Priority 3: Direct fallback to _state.currentCaptions or window._anyheroesproSessionCache
        if (st && Array.isArray(st.currentCaptions) && st.currentCaptions.length > 0) {
            return {
                captions: st.currentCaptions,
                sourceKey: 'super_intelligence',
                bannerTitle: '⚡ متصل بتاب الذكاء الاصطناعي (Super Intelligence - SI)',
                isPostMontage: false,
                preserveOption5Atomic: st.currentCaptions.some(function (c) { return Boolean(c && c.smartRulesOption5); }),
                revision: (st.sessionSuperAnyheroesproCache && st.sessionSuperAnyheroesproCache.timestamp) || 1
            };
        }

        var sess = (typeof window !== 'undefined' && window._anyheroesproSessionCache) ? window._anyheroesproSessionCache : null;
        var sessCaps = (sess && Array.isArray(sess.reorderedCaptions) && sess.reorderedCaptions.length > 0)
            ? sess.reorderedCaptions
            : ((sess && Array.isArray(sess.captions) && sess.captions.length > 0) ? sess.captions : []);
        if (sessCaps.length > 0) {
            return {
                captions: sessCaps,
                sourceKey: sess.source || 'session_cache',
                bannerTitle: '✅ متصل بذاكرة الجلسة النشطة',
                isPostMontage: sess.source === 'superAnyheroesproMontage',
                preserveOption5Atomic: sess.source === 'superAnyheroesproMontage' || sessCaps.some(function (c) { return Boolean(c && c.smartRulesOption5); }),
                revision: sess.timestamp || 1
            };
        }

        return { captions: [], sourceKey: 'empty', bannerTitle: '', isPostMontage: false, preserveOption5Atomic: false, revision: 0 };
    }

    window.initAddCaptionsFromAnyheroespro = function (forceReload) {
        var resolved = resolveLatestCaptionsForAddCaptions();
        var rawCaptions = resolved.captions || [];

        var bannerTitle = document.getElementById('anyheroespro-captions-sync-title');
        var bannerDesc = document.getElementById('anyheroespro-captions-sync-desc');

        if (!rawCaptions || rawCaptions.length === 0) {
            window.g_captions_styled._loadedFeedSig = '';
            if (bannerTitle) bannerTitle.textContent = '⚠️ لم يتم تفريغ الفيديو بعد';
            if (bannerDesc) bannerDesc.textContent = 'قم بتوليد الكابشن من SUPER anyheroespro أو Super Intelligence أو anyheroespro Chat، أو استورد ملف SRT مباشرة.';
            renderCaptionsPreview();
            renderTranscriptEditor();
            return;
        }

        var firstC = rawCaptions[0] || {};
        var lastC = rawCaptions[rawCaptions.length - 1] || {};
        var feedSig = [
            resolved.sourceKey,
            resolved.revision,
            rawCaptions.length,
            String(firstC.text || '').slice(0, 24),
            String(lastC.text || '').slice(0, 24),
            Number(lastC.end || 0).toFixed(3)
        ].join('|');

        // Preserve user's manual in-tab edits when simply switching tabs if upstream feed hasn't changed
        var existingChunks = (window.g_captions_styled.editedCaptions && window.g_captions_styled.editedCaptions.chunks) || [];
        if (!forceReload && window.g_captions_styled._loadedFeedSig === feedSig && existingChunks.length > 0) {
            renderCaptionsPreview(window.g_captions_styled.focusedCaptionChunkIndex || 0, 0);
            renderTranscriptEditor();
            return;
        }

        window.g_captions_styled._isLoadingFromAnyheroespro = true;
        try {
            window.g_captions_styled._loadedFeedSig = feedSig;
            window.g_captions_styled._activeSourceKey = resolved.sourceKey;
            window.g_captions_styled.originalCaptions = JSON.parse(JSON.stringify(rawCaptions));
            var params = Object.assign({}, getCaptionRenderParams());
            if (resolved.preserveOption5Atomic) {
                params.preserveOption5Atomic = true;
            }
            var chunks = splitCaptionsToChunks(rawCaptions, params);
            window.g_captions_styled.editedCaptions.chunks = chunks;

            // Automatically activate Orange (#FD7D00) Keyword Emphasis UI in Add Captions whenever incoming harmonized captions contain hot/important keywords!
            var hasImportantKeywords = chunks.some(function (ch) {
                return Boolean(ch && (ch.important || (Array.isArray(ch.words) && ch.words.some(function (w) { return Boolean(w && w.important); }))));
            });
            if (hasImportantKeywords && typeof $ === 'function') {
                $('#edit-transcript-emphasize-words, #checkbox-captions-graphics-emphasize').prop('checked', true);
                $('#edit-transcript-emphasize-words-advanced, #emphasize-advanced').removeClass('hidden');
                if ($('#radio-captions-keyword-orange').length > 0) {
                    $('#radio-captions-keyword-orange').prop('checked', true);
                }
            }

            // Initialize undo/redo history without triggering circular writeback
            window.g_captions_styled.editHistory = [];
            window.g_captions_styled.editHistoryIndex = -1;
            window.g_captions_styled.pushHistory();

            var totalDuration = chunks.length > 0 ? Math.max(0, (chunks[chunks.length - 1].end - chunks[0].start)).toFixed(1) : '0.0';
            if (bannerTitle) bannerTitle.textContent = resolved.bannerTitle || '✅ متصل بتاب الذكاء الاصطناعي ومُسمّع بالجلسة';
            if (bannerDesc) {
                bannerDesc.textContent = resolved.isPostMontage
                    ? ('جاهز للتطبيق المباشر على التايم لاين الممنتج: ' + chunks.length + ' كابشن نهائي (' + totalDuration + ' ثانية) مع الكلمات المفتاحية والحركة!')
                    : ('تم مزامنة عدد ' + chunks.length + ' كابشن بنجاح (' + totalDuration + ' ثانية). أي تعديل هنا يُحفظ فوراً في الجلسة!');
            }

            var prevFocus = Math.max(0, Math.min(window.g_captions_styled.focusedCaptionChunkIndex || 0, Math.max(0, chunks.length - 1)));
            var $slider = $('#range-captions-preview-transcript-progress');
            if ($slider.length > 0) {
                $slider.attr('min', 0);
                $slider.attr('max', Math.max(0, chunks.length - 1));
                $slider.val(prevFocus);
            }

            window.g_captions_styled.focusedCaptionChunkIndex = prevFocus;
            window.g_captions_styled.focusedCaptionWordIndex = 0;

            renderCaptionsPreview(prevFocus, 0);
            renderTranscriptEditor();
        } finally {
            window.g_captions_styled._isLoadingFromAnyheroespro = false;
        }
    };

    // ── 10. Custom Font Manager ──
    function injectCustomFont(fontFamilyName, base64Data) {
        var styleId = 'anyheroespro-custom-font-' + fontFamilyName.toLowerCase();
        var existing = document.getElementById(styleId);
        if (existing) existing.remove();

        var style = document.createElement('style');
        style.id = styleId;
        // Declare across all weights so bold, 700, 800, 900 match without falling back to system sans-serif
        style.textContent = '@font-face { font-family: "' + fontFamilyName + '"; src: url("' + base64Data + '"); font-weight: 100 900; font-style: normal; } ' +
                            '@font-face { font-family: "' + fontFamilyName + '"; src: url("' + base64Data + '"); font-weight: normal; font-style: normal; } ' +
                            '@font-face { font-family: "' + fontFamilyName + '"; src: url("' + base64Data + '"); font-weight: bold; font-style: normal; } ' +
                            '@font-face { font-family: "' + fontFamilyName + '"; src: url("' + base64Data + '"); font-weight: 700; font-style: normal; } ' +
                            '@font-face { font-family: "' + fontFamilyName + '"; src: url("' + base64Data + '"); font-weight: 800; font-style: normal; } ' +
                            '@font-face { font-family: "' + fontFamilyName + '"; src: url("' + base64Data + '"); font-weight: 900; font-style: normal; }';
        document.head.appendChild(style);

        if (window.FontFace) {
            try {
                var f = new FontFace(fontFamilyName, 'url(' + base64Data + ')', { weight: '100 900', style: 'normal' });
                f.load().then(function (loaded) {
                    document.fonts.add(loaded);
                    if (document.fonts.load) {
                        document.fonts.load('800 64px "' + fontFamilyName + '"').then(function () {
                            renderCaptionsPreview();
                        });
                    } else {
                        renderCaptionsPreview();
                    }
                }).catch(function (e) {
                    console.warn('[FontFace load warn]', e);
                });
            } catch (err) {
                console.warn('[FontFace init warn]', err);
            }
        }
    }

    function initCustomFontManager() {
        // 1. Resolve Arabic Custom Font (From FontManager disk scan or LocalStorage)
        var arMeta = null;
        if (typeof window !== 'undefined' && window.FontManager && typeof window.FontManager.getActiveFont === 'function') {
            arMeta = window.FontManager.getActiveFont('arabic');
        }
        var arData = localStorage.getItem('anyheroespro_custom_arabic_font_data');
        var arName = (arMeta && arMeta.familyName) || localStorage.getItem('anyheroespro_custom_arabic_font_name') || 'GE SS Two Bold';

        if (arMeta && arMeta.filePath) {
            if (!arData && typeof require === 'function') {
                try {
                    var fs = require('fs');
                    if (fs.existsSync(arMeta.filePath)) {
                        var buf = fs.readFileSync(arMeta.filePath);
                        var ext = arMeta.filePath.split('.').pop().toLowerCase();
                        var mime = (ext === 'otf') ? 'font/otf' : (ext === 'woff2' ? 'font/woff2' : 'font/ttf');
                        arData = 'data:' + mime + ';base64,' + buf.toString('base64');
                        localStorage.setItem('anyheroespro_custom_arabic_font_data', arData);
                        localStorage.setItem('anyheroespro_custom_arabic_font_name', arMeta.familyName);
                    }
                } catch (err) {
                    console.warn('[AddCaptions font read err]', err);
                }
            }
            var aliasesAr = ['CustomArabicFont', 'AnyheroesproArabicFont', arMeta.familyName, arMeta.fullName, arMeta.postScriptName];
            if (typeof window !== 'undefined' && window.FontManager) {
                window.FontManager.injectFontFace('AnyheroesproArabicFont', arData || arMeta.filePath, aliasesAr);
            }
            if (arData) injectCustomFont('CustomArabicFont', arData);

            var $arSelect = $('#select-captions-arabic-font');
            $arSelect.find('option[value="CustomArabicFont"]').remove();
            $arSelect.prepend('<option value="CustomArabicFont" selected>★ ' + escapeHtml(arName) + ' (مخصص)</option>');
            $arSelect.val('CustomArabicFont');
            $('#badge-custom-arabic-font').removeClass('hidden').text('✅ خط مخصص مفعّل: ' + arName);
            $('#btn-reset-arabic-font').removeClass('hidden');
        } else if (arData) {
            injectCustomFont('CustomArabicFont', arData);
            var $arSelect = $('#select-captions-arabic-font');
            $arSelect.find('option[value="CustomArabicFont"]').remove();
            $arSelect.prepend('<option value="CustomArabicFont" selected>★ ' + escapeHtml(arName) + ' (مخصص)</option>');
            $arSelect.val('CustomArabicFont');
            $('#badge-custom-arabic-font').removeClass('hidden').text('✅ خط مخصص مفعّل: ' + arName);
            $('#btn-reset-arabic-font').removeClass('hidden');
        }

        // 2. Resolve English Custom Font (From FontManager disk scan or LocalStorage)
        var enMeta = null;
        if (typeof window !== 'undefined' && window.FontManager && typeof window.FontManager.getActiveFont === 'function') {
            enMeta = window.FontManager.getActiveFont('english');
        }
        var enData = localStorage.getItem('anyheroespro_custom_english_font_data');
        var enName = (enMeta && enMeta.familyName) || localStorage.getItem('anyheroespro_custom_english_font_name') || 'FoundrySterling-BoldCE';

        if (enMeta && enMeta.filePath) {
            if (!enData && typeof require === 'function') {
                try {
                    var fs = require('fs');
                    if (fs.existsSync(enMeta.filePath)) {
                        var buf = fs.readFileSync(enMeta.filePath);
                        var ext = enMeta.filePath.split('.').pop().toLowerCase();
                        var mime = (ext === 'otf') ? 'font/otf' : (ext === 'woff2' ? 'font/woff2' : 'font/ttf');
                        enData = 'data:' + mime + ';base64,' + buf.toString('base64');
                        localStorage.setItem('anyheroespro_custom_english_font_data', enData);
                        localStorage.setItem('anyheroespro_custom_english_font_name', enMeta.familyName);
                    }
                } catch (err) {
                    console.warn('[AddCaptions font read err]', err);
                }
            }
            var aliasesEn = ['CustomEnglishFont', 'AnyheroesproEnglishFont', enMeta.familyName, enMeta.fullName, enMeta.postScriptName];
            if (typeof window !== 'undefined' && window.FontManager) {
                window.FontManager.injectFontFace('AnyheroesproEnglishFont', enData || enMeta.filePath, aliasesEn);
            }
            if (enData) injectCustomFont('CustomEnglishFont', enData);

            var $enSelect = $('#select-captions-english-font');
            $enSelect.find('option[value="CustomEnglishFont"]').remove();
            $enSelect.prepend('<option value="CustomEnglishFont" selected>★ ' + escapeHtml(enName) + ' (Custom)</option>');
            $enSelect.val('CustomEnglishFont');
            $('#badge-custom-english-font').removeClass('hidden').text('✅ خط مخصص مفعّل: ' + enName);
            $('#btn-reset-english-font').removeClass('hidden');
        } else if (enData) {
            injectCustomFont('CustomEnglishFont', enData);
            var $enSelect = $('#select-captions-english-font');
            $enSelect.find('option[value="CustomEnglishFont"]').remove();
            $enSelect.prepend('<option value="CustomEnglishFont" selected>★ ' + escapeHtml(enName) + ' (Custom)</option>');
            $enSelect.val('CustomEnglishFont');
            $('#badge-custom-english-font').removeClass('hidden').text('✅ خط مخصص مفعّل: ' + enName);
            $('#btn-reset-english-font').removeClass('hidden');
        }

        // 3. Register cross-tab synchronizer
        window._onCustomFontUpdated = function (type, meta) {
            console.log('[AddCaptions] Received custom font update:', type, meta);
            initCustomFontManager();
            renderCaptionsPreview();
        };

        // 4. Setup Upload Listeners for Arabic Font
        $('#btn-upload-arabic-font').off('click').on('click', function () {
            $('#input-upload-arabic-font').click();
        });

        $('#input-upload-arabic-font').off('change').on('change', async function (e) {
            var file = e.target.files && e.target.files[0];
            if (!file) return;

            try {
                if (window.FontManager && typeof window.FontManager.installCustomFont === 'function') {
                    var meta = await window.FontManager.installCustomFont(file, 'arabic');
                    initCustomFontManager();
                    renderCaptionsPreview();
                    return;
                }
            } catch (fmErr) {
                console.warn('[FontManager upload fallback]', fmErr);
            }

            var reader = new FileReader();
            reader.onload = function (evt) {
                var base64Data = evt.target.result;
                var fontName = file.name.replace(/\.[^/.]+$/, "");
                try {
                    localStorage.setItem('anyheroespro_custom_arabic_font_data', base64Data);
                    localStorage.setItem('anyheroespro_custom_arabic_font_name', fontName);
                } catch (storageErr) {
                    console.warn('[LocalStorage Font Save Warn]', storageErr);
                }
                injectCustomFont('CustomArabicFont', base64Data);
                var $arSelect = $('#select-captions-arabic-font');
                $arSelect.find('option[value="CustomArabicFont"]').remove();
                $arSelect.prepend('<option value="CustomArabicFont" selected>★ ' + escapeHtml(fontName) + ' (مخصص)</option>');
                $arSelect.val('CustomArabicFont');
                $('#badge-custom-arabic-font').removeClass('hidden').text('✅ خط مخصص مفعّل: ' + fontName);
                $('#btn-reset-arabic-font').removeClass('hidden');
                renderCaptionsPreview();
            };
            reader.readAsDataURL(file);
        });

        $('#btn-reset-arabic-font').off('click').on('click', function () {
            localStorage.removeItem('anyheroespro_custom_arabic_font_data');
            localStorage.removeItem('anyheroespro_custom_arabic_font_name');
            localStorage.removeItem('anyheroespro_custom_arabic_font');
            $('#select-captions-arabic-font option[value="CustomArabicFont"]').remove();
            $('#select-captions-arabic-font').val('Cairo');
            $('#badge-custom-arabic-font').addClass('hidden');
            $(this).addClass('hidden');
            renderCaptionsPreview();
        });

        // 5. Setup Upload Listeners for English Font
        $('#btn-upload-english-font').off('click').on('click', function () {
            $('#input-upload-english-font').click();
        });

        $('#input-upload-english-font').off('change').on('change', async function (e) {
            var file = e.target.files && e.target.files[0];
            if (!file) return;

            try {
                if (window.FontManager && typeof window.FontManager.installCustomFont === 'function') {
                    var meta = await window.FontManager.installCustomFont(file, 'english');
                    initCustomFontManager();
                    renderCaptionsPreview();
                    return;
                }
            } catch (fmErr) {
                console.warn('[FontManager upload fallback]', fmErr);
            }

            var reader = new FileReader();
            reader.onload = function (evt) {
                var base64Data = evt.target.result;
                var fontName = file.name.replace(/\.[^/.]+$/, "");
                try {
                    localStorage.setItem('anyheroespro_custom_english_font_data', base64Data);
                    localStorage.setItem('anyheroespro_custom_english_font_name', fontName);
                } catch (storageErr) {
                    console.warn('[LocalStorage Font Save Warn]', storageErr);
                }
                injectCustomFont('CustomEnglishFont', base64Data);
                var $enSelect = $('#select-captions-english-font');
                $enSelect.find('option[value="CustomEnglishFont"]').remove();
                $enSelect.prepend('<option value="CustomEnglishFont" selected>★ ' + escapeHtml(fontName) + ' (Custom)</option>');
                $enSelect.val('CustomEnglishFont');
                $('#badge-custom-english-font').removeClass('hidden').text('✅ خط مخصص مفعّل: ' + fontName);
                $('#btn-reset-english-font').removeClass('hidden');
                renderCaptionsPreview();
            };
            reader.readAsDataURL(file);
        });

        $('#btn-reset-english-font').off('click').on('click', function () {
            localStorage.removeItem('anyheroespro_custom_english_font_data');
            localStorage.removeItem('anyheroespro_custom_english_font_name');
            localStorage.removeItem('anyheroespro_custom_english_font');
            $('#select-captions-english-font option[value="CustomEnglishFont"]').remove();
            $('#select-captions-english-font').val('Montserrat');
            $('#badge-custom-english-font').addClass('hidden');
            $(this).addClass('hidden');
            renderCaptionsPreview();
        });

        // 6. Select dropdown and color change listeners
        $('#select-captions-arabic-font, #select-captions-english-font, #select-captions-display-mode, #select-captions-text-direction, #select-captions-language-mode, #select-captions-shape-style, #checkbox-captions-keyword-glow').off('change.captionsSync').on('change.captionsSync', function () {
            renderCaptionsPreview();
            renderTranscriptEditor();
        });

        $('#input-captions-normal-box-colour, #input-captions-normal-font-colour, #input-captions-keyword-box-colour, #input-captions-keyword-font-colour').off('input change').on('input change', function () {
            var val = $(this).val();
            var id = $(this).attr('id');
            if (id === 'input-captions-normal-box-colour') $('#hex-captions-normal-box-colour').text(val.toUpperCase());
            if (id === 'input-captions-normal-font-colour') $('#hex-captions-normal-font-colour').text(val.toUpperCase());
            if (id === 'input-captions-keyword-box-colour') $('#hex-captions-keyword-box-colour').text(val.toUpperCase());
            if (id === 'input-captions-keyword-font-colour') $('#hex-captions-keyword-font-colour').text(val.toUpperCase());
            renderCaptionsPreview();
        });
    }

    // ── 11. Interactive Playback Loop (► Play / ■ Stop) ──
    var g_playback = {
        isPlaying: false,
        animFrameId: null,
        startRealTime: 0,
        startAudioTime: 0,
        totalDuration: 0
    };

    var g_pulseRafId = null;

    function triggerPreviewShapePulse(chunkIdx, wordIdx) {
        if (g_playback.isPlaying) return;
        if (typeof requestAnimationFrame !== 'function') {
            renderCaptionsPreview(chunkIdx, wordIdx);
            return;
        }
        if (g_pulseRafId) {
            cancelAnimationFrame(g_pulseRafId);
            g_pulseRafId = null;
        }
        var chunks = (window.g_captions_styled && window.g_captions_styled.editedCaptions && window.g_captions_styled.editedCaptions.chunks) || [];
        var cIdx = (typeof chunkIdx === 'number') ? chunkIdx : (window.g_captions_styled.focusedCaptionChunkIndex || 0);
        var wIdx = (typeof wordIdx === 'number') ? wordIdx : (window.g_captions_styled.focusedCaptionWordIndex || 0);
        var chunk = chunks[cIdx];
        if (!chunk) {
            renderCaptionsPreview(cIdx, wIdx);
            return;
        }
        var t0 = performance.now();
        var pulseDurMs = 450;
        function tick() {
            if (g_playback.isPlaying) { g_pulseRafId = null; return; }
            var elSec = (performance.now() - t0) / 1000;
            renderCaptionsPreview(cIdx, wIdx, {
                chunkIndex: cIdx,
                elapsedSec: elSec,
                durationSec: Math.max(0.45, (chunk.end || 0.8) - (chunk.start || 0)),
                wordElapsedSec: elSec,
                wordDurationSec: 0.45,
                isPlaying: true
            });
            if (elSec * 1000 < pulseDurMs) {
                g_pulseRafId = requestAnimationFrame(tick);
            } else {
                g_pulseRafId = null;
            }
        }
        g_pulseRafId = requestAnimationFrame(tick);
    }

    function startPreviewPlayback() {
        if (g_pulseRafId) {
            cancelAnimationFrame(g_pulseRafId);
            g_pulseRafId = null;
        }
        var chunks = window.g_captions_styled.editedCaptions.chunks || [];
        if (chunks.length === 0) return;

        var currentChunkIdx = window.g_captions_styled.focusedCaptionChunkIndex || 0;
        if (currentChunkIdx >= chunks.length) currentChunkIdx = 0;
        var currentChunk = chunks[currentChunkIdx];

        var totalDuration = chunks[chunks.length - 1].end || 1;
        g_playback.totalDuration = totalDuration;
        g_playback.startAudioTime = currentChunk.start;
        g_playback.startRealTime = performance.now();
        g_playback.isPlaying = true;
        g_playback.sharedAudio = null;

        // Synchronize real session audio playback if available via AnyheroesproLiveCaptionStudio
        if (window.AnyheroesproLiveCaptionStudio && typeof window.AnyheroesproLiveCaptionStudio.getSharedAudioElement === 'function') {
            var stObj = window.AnyheroesproLiveCaptionStudio.getState ? window.AnyheroesproLiveCaptionStudio.getState() : null;
            var tryStartAudio = function () {
                var aEl = window.AnyheroesproLiveCaptionStudio.getSharedAudioElement();
                if (aEl && aEl.src) {
                    try {
                        aEl.currentTime = Math.max(0, currentChunk.start);
                        aEl.play().catch(function () {});
                        g_playback.sharedAudio = aEl;
                    } catch (_) {}
                }
            };
            if (stObj && stObj.audioBlobUrl) {
                tryStartAudio();
            } else if (typeof window.AnyheroesproLiveCaptionStudio.openOrRefresh === 'function') {
                window.AnyheroesproLiveCaptionStudio.openOrRefresh({ autoLoadAudio: true }).then(function () {
                    if (g_playback.isPlaying) {
                        g_playback.startRealTime = performance.now();
                        tryStartAudio();
                    }
                }).catch(function () {});
            }
        }

        $('#button-captions-preview-transcript-play').addClass('hidden');
        $('#button-captions-preview-transcript-stop').removeClass('hidden');

        function step() {
            if (!g_playback.isPlaying) return;

            var currentAudioTime;
            if (g_playback.sharedAudio && !g_playback.sharedAudio.paused && !isNaN(g_playback.sharedAudio.currentTime)) {
                currentAudioTime = g_playback.sharedAudio.currentTime;
            } else {
                var elapsed = (performance.now() - g_playback.startRealTime) / 1000;
                currentAudioTime = g_playback.startAudioTime + elapsed;
            }

            // Find matching chunk
            var chunkIdx = chunks.findIndex(function (c) {
                return currentAudioTime >= c.start && currentAudioTime <= c.end;
            });

            if (chunkIdx === -1) {
                chunkIdx = chunks.findIndex(function (c) {
                    return c.start >= currentAudioTime;
                });
            }

            if (chunkIdx === -1 || currentAudioTime > totalDuration) {
                stopPreviewPlayback();
                return;
            }

            var chunk = chunks[chunkIdx];
            var params = getCaptionRenderParams();
            var stepInfo = resolveChunkStepAtTime(chunk, currentAudioTime, params);
            var wordIdx = stepInfo.step.startWordIdx;

            window.g_captions_styled.focusedCaptionChunkIndex = chunkIdx;
            window.g_captions_styled.focusedCaptionWordIndex = wordIdx;

            // Update Progress UI
            var pct = Math.min(100, Math.max(0, (currentAudioTime / totalDuration) * 100));
            $('#range-captions-preview-transcript-progress-fill').css('width', pct + '%');
            $('#range-captions-preview-transcript-progress-thumb').css('left', pct + '%');
            $('#captions-preview-time-display').text(formatSeconds(currentAudioTime) + ' / ' + formatSeconds(totalDuration));
            $('#range-captions-preview-transcript-progress').val(chunkIdx);

            renderCaptionsPreview(chunkIdx, wordIdx, {
                chunkIndex: chunkIdx,
                elapsedSec: Math.max(0, currentAudioTime - chunk.start),
                durationSec: Math.max(0.15, (chunk.end || 0.8) - (chunk.start || 0)),
                wordElapsedSec: Math.max(0, currentAudioTime - stepInfo.step.start),
                wordDurationSec: Math.max(0.10, stepInfo.step.end - stepInfo.step.start),
                prevWordIdx: stepInfo.prevWordIdx,
                isPlaying: true
            });

            // Highlight word in editor
            $('.caption-chunk-row').removeClass('border-purple-500/80 bg-purple-950/20');
            $('.caption-chunk-row[data-chunk-index="' + chunkIdx + '"]').addClass('border-purple-500/80 bg-purple-950/20');
            $('.caption-word-badge').removeClass('bg-purple-600 text-white font-bold');
            $('.caption-word-badge[data-chunk-index="' + chunkIdx + '"][data-word-index="' + wordIdx + '"]').addClass('bg-purple-600 text-white font-bold');

            g_playback.animFrameId = requestAnimationFrame(step);
        }

        g_playback.animFrameId = requestAnimationFrame(step);
    }

    function stopPreviewPlayback() {
        g_playback.isPlaying = false;
        if (g_playback.sharedAudio && !g_playback.sharedAudio.paused) {
            try { g_playback.sharedAudio.pause(); } catch (_) {}
        }
        g_playback.sharedAudio = null;
        if (g_playback.animFrameId) {
            cancelAnimationFrame(g_playback.animFrameId);
            g_playback.animFrameId = null;
        }
        $('#button-captions-preview-transcript-stop').addClass('hidden');
        $('#button-captions-preview-transcript-play').removeClass('hidden');
    }

    // ── 12. Timeline Application & Export ──
    function findExportFfmpeg() {
        try {
            if (typeof process !== 'undefined' && process.env && process.env.ANYHEROESPRO_TEST_NO_FFMPEG === '1') return null;
            var fs = require('fs');
            var path = require('path');
            var candidates = [];
            if (typeof findFFmpeg === 'function') {
                var ff0 = findFFmpeg();
                if (ff0) candidates.push(ff0);
            }
            if (typeof window !== 'undefined' && typeof window.findFFmpeg === 'function') {
                var ff1 = window.findFFmpeg();
                if (ff1) candidates.push(ff1);
            }
            candidates.push('C:\\ffmpeg\\bin\\ffmpeg.exe');
            if (typeof __dirname === 'string') {
                candidates.push(path.resolve(__dirname, 'ffmpeg', 'ffmpeg.exe'));
                candidates.push(path.resolve(__dirname, '..', 'ffmpeg', 'ffmpeg.exe'));
            }
            for (var i = 0; i < candidates.length; i++) {
                try {
                    if (candidates[i] && fs.existsSync(candidates[i]) && fs.statSync(candidates[i]).size > 50000) {
                        return candidates[i];
                    }
                } catch (_) {}
            }
        } catch (_) {}
        return null;
    }

    function shouldChunkExportAnimatedMov(chunk, steps, params, ffmpegPath) {
        if (!ffmpegPath) return false;
        var mode = getEffectiveDisplayMode(params);
        if (steps.length > 1 && (mode === 'karaoke-box' || !!params.animation_box)) {
            return true; // Smooth word-to-word highlight glide, pop & shape shake inside 1 clean clip
        }
        var chunkHasKw = !params.is_all_green && steps.some(function (s) { return !!s.isKeyword; });
        if (chunkHasKw && params.keyword_glow) {
            return true; // Orange volumetric aura pulse, shimmer sweep & keyword impact shake
        }
        if (params.wiggle || params.animation_box_pop || params.tilt || params.animation_fade || params.animation_blur) {
            return true;
        }
        if (params.animation && (params.animation_pop || params.animation_grow || params.animation_glow || params.animation_highlight || params.animation_reveal || params.animation_underline || params.animation_box)) {
            return true;
        }
        if (params.text_motion && params.text_motion !== 'none') {
            return true;
        }
        if (chunkHasKw && params.keyword_motion && params.keyword_motion !== 'steady') {
            return true;
        }
        return false;
    }

    function computeCropBandForExport(params, canvasW, canvasH, chunk) {
        var cH = canvasH || 1920;
        var vPos = Math.round(cH * (params.vertical_position || 0.66)) + (params.box_position_y_offset || 0);
        if (params.multiline || (params.font_size && params.font_size > 90)) {
            return { y: 0, h: cH };
        }
        var textLen = chunk && chunk.text ? String(chunk.text).trim().length : 28;
        var hasExplicitLineBreak = chunk && chunk.text && /[\r\n]/.test(chunk.text);
        var halfBand = 200; // 400px ultra-fast tight band for crisp 1-line captions (includes glow, shadow & bounce headroom)
        if (hasExplicitLineBreak || textLen > 24 || (params.font_size && params.font_size > 74)) {
            halfBand = 270; // 540px band when wrapping onto 2 lines
        }
        if (textLen > 48) {
            halfBand = 380; // 760px band for extra-long multi-line chunks
        }
        var rawY = Math.max(0, Math.min(cH - 2, vPos - halfBand));
        rawY = rawY - (rawY % 2);
        var rawEnd = Math.min(cH, rawY + halfBand * 2);
        var bandH = rawEnd - rawY;
        bandH = bandH - (bandH % 2);
        if (bandH < 200 || bandH >= cH - 120) {
            return { y: 0, h: cH };
        }
        return { y: rawY, h: bandH };
    }

    // Max bytes of raw RGBA a single chunk may hold in RAM; above this it streams to disk.
    var RAW_MEMORY_SINK_LIMIT_BYTES = 64 * 1024 * 1024;
    // Max raw bytes held by ALL in-flight FFmpeg encodes at once (CEP renderer heap is limited).
    var RAW_INFLIGHT_BUDGET_BYTES = 640 * 1024 * 1024;

    function computeAdaptiveEncodeConcurrency(totalJobs, totalWords, perJobRamBytes) {
        if (!totalJobs || totalJobs <= 1) return Math.max(1, totalJobs || 1);
        var wordsCount = Math.max(totalJobs * 2, Number(totalWords) || 0);
        // Word-scaled parallel workers (capped at 12 FFmpeg processes: more only thrashes RAM/CPU inside CEP)
        var targetWorkers = Math.max(4, Math.min(12, Math.ceil(wordsCount / 6)));
        var memCap = 12;
        try {
            var os = require('os');
            var freeMem = typeof os.freemem === 'function' ? os.freemem() : 0;
            var perJob = Math.max(1, Math.min(perJobRamBytes || 0, RAW_MEMORY_SINK_LIMIT_BYTES));
            var budget = Math.min(RAW_INFLIGHT_BUDGET_BYTES, freeMem > 0 ? freeMem * 0.30 : RAW_INFLIGHT_BUDGET_BYTES);
            if (perJob > 1) memCap = Math.max(2, Math.floor(budget / perJob));
        } catch (_) {}
        return Math.max(1, Math.min(totalJobs, targetWorkers, memCap));
    }

    function streamBufferToStdin(stdinStream, buf) {
        if (!stdinStream || !buf) return;
        stdinStream.on('error', function () {});
        var CHUNK_BYTES = 4 * 1024 * 1024;
        if (buf.length <= CHUNK_BYTES) {
            stdinStream.end(buf);
            return;
        }
        var offset = 0;
        function pump() {
            while (offset < buf.length) {
                var end = Math.min(buf.length, offset + CHUNK_BYTES);
                var ok = stdinStream.write(buf.subarray(offset, end));
                offset = end;
                if (!ok) {
                    stdinStream.once('drain', pump);
                    return;
                }
            }
            stdinStream.end();
        }
        pump();
    }

    function encodeRawBandToQtrleMov(ffmpegPath, rawSource, bandY, bandH, canvasW, canvasH, fps, movPath) {
        var useMemoryPipe = Buffer.isBuffer(rawSource);
        return new Promise(function (resolve, reject) {
            var spawn = require('child_process').spawn;
            var args = [
                '-nostdin', '-y', '-hide_banner', '-loglevel', 'error',
                '-f', 'rawvideo', '-pix_fmt', 'rgba',
                '-s', canvasW + 'x' + bandH,
                '-r', String(fps),
                '-i', useMemoryPipe ? 'pipe:0' : rawSource
            ];
            if (bandH < canvasH) {
                args.push('-vf', 'pad=' + canvasW + ':' + canvasH + ':0:' + bandY + ':0x00000000');
            }
            args.push('-c:v', 'qtrle', '-pix_fmt', 'argb', movPath);
            var proc = spawn(ffmpegPath, args, {
                windowsHide: true,
                stdio: [useMemoryPipe ? 'pipe' : 'ignore', 'ignore', 'pipe']
            });
            var errMsg = '';
            if (proc.stderr) {
                proc.stderr.on('data', function (d) { errMsg += d.toString(); });
            }
            proc.on('error', function (err) { reject(err); });
            proc.on('close', function (code) {
                if (code === 0) resolve(movPath);
                else reject(new Error('ffmpeg qtrle exited ' + code + ': ' + errMsg));
            });
            if (useMemoryPipe && proc.stdin) {
                streamBufferToStdin(proc.stdin, rawSource);
            }
        });
    }

    function buildMotionAnimDescriptor(params, isKeyword, chunkIdx) {
        var anim = {};
        if ((params.animation && params.animation_pop) || params.animation_box_pop || (isKeyword && params.keyword_glow)) {
            anim.pop = true;
            anim.popScalePeak = isKeyword ? 114 : 110;
        }
        if (params.wiggle) {
            anim.wiggle = true;
            anim.wiggleFreq = params.wiggle_frequency || 4;
            anim.wiggleAmp = params.wiggle_amplitude || 8;
        }
        if (params.tilt) {
            anim.tilt = true;
            anim.tiltDeg = ((chunkIdx % 2 === 0 ? 1 : -1) * (params.tilt_amount || 5));
        }
        if (params.animation && params.animation_grow) {
            anim.grow = true;
        }
        if (params.animation_fade) {
            anim.fadeIn = params.animation_fade_in !== false;
            anim.fadeOut = params.animation_fade_out !== false;
        }
        return Object.keys(anim).length > 0 ? anim : null;
    }

    function renderAnimatedChunkToMemoryBuffer(chunk, chunkIdx, steps, params, canvasCtx, seqW, seqH, fps, diskSinkPath) {
        var cStart = steps[0].start;
        var cEnd = steps[steps.length - 1].end;
        var dur = Math.max(0.16, cEnd - cStart);
        var totalFrames = Math.max(4, Math.ceil(dur * fps));
        var actualDur = totalFrames / fps;
        var band = computeCropBandForExport(params, seqW, seqH, chunk);
        // 🛡️ Memory guard (fix for "Array buffer allocation failed"): long / full-height chunks are streamed frame-by-frame
        // to a raw file on disk instead of being concatenated into one giant in-memory buffer.
        var frameBytes = seqW * band.h * 4;
        var useDiskSink = Boolean(diskSinkPath) && (frameBytes * totalFrames > RAW_MEMORY_SINK_LIMIT_BYTES);
        var sinkFd = null;
        if (useDiskSink) {
            try { sinkFd = require('fs').openSync(diskSinkPath, 'w'); } catch (_eFd) { sinkFd = null; useDiskSink = false; }
        }

        var hasPopAnim = !!(params.animation && params.animation_pop);
        var hasBoxPop = !!params.animation_box_pop;
        var hasFade = !!params.animation_fade;
        var fadeDur = Math.min(0.18, dur * 0.28);
        var chunkHasKw = !params.is_all_green && (!!chunk.important || steps.some(function (s) { return !!s.isKeyword; }));

        var frameBuffers = new Array(totalFrames);
        var prevFrameBuf = null;
        var prevStepIdx = -1;
        var prevWasDynamic = true;

        for (var f = 0; f < totalFrames; f++) {
            var t = cStart + (f / fps);
            var resolved = resolveChunkStepAtTime(chunk, t, params);
            var elapsedSec = Math.max(0, t - cStart);
            var wordElapsedSec = Math.max(0, t - resolved.step.start);
            var isStepKw = !params.is_all_green && !!resolved.step.isKeyword;

            var isGliding = resolved.prevWordIdx !== null && resolved.prevWordIdx !== resolved.step.startWordIdx && wordElapsedSec < 0.085;
            var isBouncing = (hasPopAnim || hasBoxPop || params.wiggle || (isStepKw && params.keyword_glow)) && wordElapsedSec < 0.35;
            var isFading = hasFade && (elapsedSec < fadeDur || (dur - elapsedSec) < fadeDur);
            var isBlurring = !!params.animation_blur && wordElapsedSec < 0.12;
            var isShimmering = (isStepKw || chunkHasKw) && !!params.keyword_glow;
            var isFrameDynamic = isGliding || isBouncing || !!params.wiggle || !!(params.animation && params.animation_grow) || isFading || isBlurring || isShimmering;

            var canReusePrev = prevFrameBuf !== null &&
                f > 0 &&
                resolved.stepIndex === prevStepIdx &&
                !isFrameDynamic &&
                !prevWasDynamic;

            if (canReusePrev) {
                if (useDiskSink) require('fs').writeSync(sinkFd, prevFrameBuf);
                else frameBuffers[f] = prevFrameBuf;
            } else {
                canvasCtx.clearRect(0, 0, seqW, seqH);
                drawCaptionChunkOnContext(canvasCtx, chunk, resolved.step.startWordIdx, params, seqW, seqH, {
                    chunkIndex: chunkIdx,
                    elapsedSec: elapsedSec,
                    durationSec: Math.max(0.16, dur),
                    wordElapsedSec: wordElapsedSec,
                    wordDurationSec: Math.max(0.08, resolved.step.end - resolved.step.start),
                    prevWordIdx: resolved.prevWordIdx,
                    isExport: true
                });
                var imgData = canvasCtx.getImageData(0, band.y, seqW, band.h);
                var frameCopy = Buffer.from(imgData.data.buffer, imgData.data.byteOffset, imgData.data.byteLength);
                // Clone slice so reused Canvas ImageData backing buffer cannot mutate previous frames
                var ownedFrame = Buffer.allocUnsafe(frameCopy.length);
                frameCopy.copy(ownedFrame);
                if (useDiskSink) require('fs').writeSync(sinkFd, ownedFrame);
                else frameBuffers[f] = ownedFrame;
                prevFrameBuf = ownedFrame;
            }
            prevStepIdx = resolved.stepIndex;
            prevWasDynamic = isFrameDynamic;
        }

        if (useDiskSink) {
            try { require('fs').closeSync(sinkFd); } catch (_eClose) {}
            frameBuffers = null;
        }
        return {
            rawBuffer: useDiskSink ? null : Buffer.concat(frameBuffers),
            rawPath: useDiskSink ? diskSinkPath : null,
            rawBytes: frameBytes * totalFrames,
            band: band,
            cStart: cStart,
            cEnd: cEnd,
            actualDur: actualDur,
            totalFrames: totalFrames
        };
    }

    function buildExportClipsForChunks(chunks, params, canvasCtx, offscreenCanvas, exportDir, ffmpegPath, onProgress, exportOpts) {
        var fs = require('fs');
        var path = require('path');
        var clipsData = [];
        var encodeJobs = [];
        var clipIndex = 0;
        var rawFps = exportOpts && typeof exportOpts.fps === 'number' ? exportOpts.fps : (params && typeof params.export_fps === 'number' ? params.export_fps : 30);
        var fps = Math.max(15, Math.min(60, Math.round(rawFps || 30)));
        var seqW = offscreenCanvas.width || 1080;
        var seqH = offscreenCanvas.height || 1920;
        var useDiskRaw = Boolean(exportOpts && exportOpts.useDiskRaw === true);

        for (var i = 0; i < chunks.length; i++) {
            var chunk = chunks[i];
            var steps = buildChunkHighlightSteps(chunk, params);
            if (!steps || steps.length === 0) continue;

            if (shouldChunkExportAnimatedMov(chunk, steps, params, ffmpegPath)) {
                var rendered = renderAnimatedChunkToMemoryBuffer(chunk, i, steps, params, canvasCtx, seqW, seqH, fps);
                var movName = 'caption_' + String(clipIndex++).padStart(4, '0') + '.mov';
                var movPath = path.join(exportDir, movName);
                var jobRawPath = null;
                if (useDiskRaw) {
                    jobRawPath = path.join(exportDir, 'raw_' + clipIndex + '.rgba');
                    fs.writeFileSync(jobRawPath, rendered.rawBuffer);
                }

                encodeJobs.push({
                    rawPath: jobRawPath,
                    rawBuffer: useDiskRaw ? null : rendered.rawBuffer,
                    movPath: movPath,
                    bandY: rendered.band.y,
                    bandH: rendered.band.h,
                    seqW: seqW,
                    seqH: seqH,
                    fps: fps
                });
                clipsData.push({
                    name: movName,
                    path: movPath.replace(/\\/g, '/'),
                    start: rendered.cStart,
                    end: Math.max(rendered.cStart + 0.08, Math.min(rendered.cEnd, rendered.cStart + rendered.actualDur)),
                    isVideo: true,
                    anim: null
                });
            } else {
                // Static / Fallback Step PNGs (never skips multi-word steps; passes motion keyframes descriptor to Premiere!)
                for (var sIdx = 0; sIdx < steps.length; sIdx++) {
                    var step = steps[sIdx];
                    var stepDur = Math.max(0.05, step.end - step.start);
                    canvasCtx.clearRect(0, 0, seqW, seqH);
                    drawCaptionChunkOnContext(canvasCtx, chunk, step.startWordIdx, params, seqW, seqH, {
                        chunkIndex: i,
                        elapsedSec: stepDur * 0.45,
                        durationSec: stepDur,
                        wordElapsedSec: stepDur * 0.45,
                        wordDurationSec: stepDur,
                        prevWordIdx: sIdx > 0 ? steps[sIdx - 1].startWordIdx : null,
                        isExport: false
                    });

                    var dataUrl = offscreenCanvas.toDataURL('image/png');
                    var base64Data = dataUrl.replace(/^data:image\/png;base64,/, '');
                    var fileName = 'caption_' + String(clipIndex++).padStart(4, '0') + '.png';
                    var filePath = path.join(exportDir, fileName);

                    fs.writeFileSync(filePath, base64Data, 'base64');
                    clipsData.push({
                        name: fileName,
                        path: filePath.replace(/\\/g, '/'),
                        start: step.start,
                        end: step.end,
                        wordIndex: step.startWordIdx,
                        isKeyword: !!step.isKeyword,
                        isVideo: false,
                        anim: buildMotionAnimDescriptor(params, !!step.isKeyword, i)
                    });
                }
            }
            if (typeof onProgress === 'function') {
                onProgress('prepare', i + 1, chunks.length);
            }
        }

        return { clipsData: clipsData, encodeJobs: encodeJobs };
    }

    async function runEncodeJobsPool(ffmpegPath, jobs, concurrency, onProgress, totalWordsHint) {
        if (!jobs || jobs.length === 0) return;
        var fs = require('fs');
        var nextIdx = 0;
        var doneCount = 0;
        var workers = [];
        var sampleBufSize = (jobs[0] && jobs[0].rawBuffer) ? jobs[0].rawBuffer.length : (1080 * 400 * 4 * 25);
        var autoWorkers = computeAdaptiveEncodeConcurrency(jobs.length, totalWordsHint, sampleBufSize);
        var maxWorkers = concurrency ? Math.max(1, Math.min(concurrency, jobs.length)) : autoWorkers;

        async function worker() {
            while (nextIdx < jobs.length) {
                var j = jobs[nextIdx++];
                var src = j.rawBuffer || j.rawPath;
                try {
                    await encodeRawBandToQtrleMov(ffmpegPath, src, j.bandY, j.bandH, j.seqW, j.seqH, j.fps, j.movPath);
                } finally {
                    j.rawBuffer = null;
                    try { if (j.rawPath && fs.existsSync(j.rawPath)) fs.unlinkSync(j.rawPath); } catch (_) {}
                }
                doneCount++;
                if (typeof onProgress === 'function') {
                    onProgress('encode', doneCount, jobs.length, maxWorkers);
                }
            }
        }

        for (var w = 0; w < maxWorkers; w++) {
            workers.push(worker());
        }
        await Promise.all(workers);
    }

    async function exportStyledCaptionsParallelStreaming(chunks, params, canvasCtx, offscreenCanvas, exportDir, ffmpegPath, onProgress, exportOpts) {
        var fs = require('fs');
        var path = require('path');
        var clipsData = [];
        var encodeJobs = [];
        var clipIndex = 0;
        var rawFps = exportOpts && typeof exportOpts.fps === 'number' ? exportOpts.fps : (params && typeof params.export_fps === 'number' ? params.export_fps : 30);
        var fps = Math.max(15, Math.min(60, Math.round(rawFps || 30)));
        var seqW = offscreenCanvas.width || 1080;
        var seqH = offscreenCanvas.height || 1920;

        var totalWords = 0;
        var planItems = [];
        for (var c = 0; c < chunks.length; c++) {
            var ch = chunks[c];
            var st = buildChunkHighlightSteps(ch, params);
            if (!st || st.length === 0) continue;
            totalWords += (Array.isArray(ch.words) && ch.words.length > 0) ? ch.words.length : String(ch.text || '').split(/\s+/).filter(Boolean).length;
            planItems.push({ chunk: ch, chunkIdx: c, steps: st });
        }

        var sampleBand = planItems.length > 0 ? computeCropBandForExport(params, seqW, seqH, planItems[0].chunk) : { y: 0, h: 400 };
        var sampleClipRam = seqW * sampleBand.h * 4 * 28;
        var maxWorkers = ffmpegPath
            ? (exportOpts && typeof exportOpts.concurrency === 'number'
                ? Math.max(1, Math.min(exportOpts.concurrency, planItems.length || 1))
                : computeAdaptiveEncodeConcurrency(planItems.length || 1, totalWords, sampleClipRam))
            : 1;

        var activePromises = [];
        var encodedDone = 0;
        var queuedMovTotal = 0;
        var inflightRamBytes = 0;

        for (var p = 0; p < planItems.length; p++) {
            var item = planItems[p];
            var chunk = item.chunk;
            var steps = item.steps;

            if (shouldChunkExportAnimatedMov(chunk, steps, params, ffmpegPath)) {
                var movName = 'caption_' + String(clipIndex++).padStart(4, '0') + '.mov';
                var movPath = path.join(exportDir, movName);
                var sinkPath = path.join(exportDir, 'raw_' + clipIndex + '.rgba');
                var rendered = renderAnimatedChunkToMemoryBuffer(chunk, item.chunkIdx, steps, params, canvasCtx, seqW, seqH, fps, sinkPath);
                var clipMeta = {
                    name: movName,
                    path: movPath.replace(/\\/g, '/'),
                    start: rendered.cStart,
                    end: Math.max(rendered.cStart + 0.08, Math.min(rendered.cEnd, rendered.cStart + rendered.actualDur)),
                    isVideo: true,
                    anim: null
                };
                clipsData.push(clipMeta);
                queuedMovTotal++;

                // Backpressure guard: bounded worker count AND bounded raw bytes in RAM across all in-flight encodes
                var itemRamBytes = rendered.rawBuffer ? rendered.rawBuffer.length : 0;
                while (activePromises.length >= maxWorkers || (activePromises.length > 0 && inflightRamBytes + itemRamBytes > RAW_INFLIGHT_BUDGET_BYTES)) {
                    await Promise.race(activePromises);
                }
                inflightRamBytes += itemRamBytes;

                (function (rawSrc, bandObj, targetMov, curPrep, ramBytes, diskRaw) {
                    var encJob = encodeRawBandToQtrleMov(ffmpegPath, rawSrc, bandObj.y, bandObj.h, seqW, seqH, fps, targetMov)
                        .then(function () {
                            rawSrc = null;
                            encodedDone++;
                            if (typeof onProgress === 'function') {
                                onProgress('stream', encodedDone, planItems.length, maxWorkers, curPrep);
                            }
                        })
                        .finally(function () {
                            rawSrc = null;
                            inflightRamBytes = Math.max(0, inflightRamBytes - ramBytes);
                            if (diskRaw) { try { if (fs.existsSync(diskRaw)) fs.unlinkSync(diskRaw); } catch (_eUn) {} }
                            var slot = activePromises.indexOf(encJob);
                            if (slot !== -1) activePromises.splice(slot, 1);
                        });
                    activePromises.push(encJob);
                    encodeJobs.push({ movPath: targetMov, bandY: bandObj.y, bandH: bandObj.h, seqW: seqW, seqH: seqH, fps: fps });
                })(rendered.rawBuffer || rendered.rawPath, rendered.band, movPath, p + 1, itemRamBytes, rendered.rawPath);
                rendered.rawBuffer = null;
            } else {
                for (var sIdx = 0; sIdx < steps.length; sIdx++) {
                    var step = steps[sIdx];
                    var stepDur = Math.max(0.05, step.end - step.start);
                    canvasCtx.clearRect(0, 0, seqW, seqH);
                    drawCaptionChunkOnContext(canvasCtx, chunk, step.startWordIdx, params, seqW, seqH, {
                        chunkIndex: item.chunkIdx,
                        elapsedSec: stepDur * 0.45,
                        durationSec: stepDur,
                        wordElapsedSec: stepDur * 0.45,
                        wordDurationSec: stepDur,
                        prevWordIdx: sIdx > 0 ? steps[sIdx - 1].startWordIdx : null,
                        isExport: false
                    });
                    var dataUrl = offscreenCanvas.toDataURL('image/png');
                    var base64Data = dataUrl.replace(/^data:image\/png;base64,/, '');
                    var fileName = 'caption_' + String(clipIndex++).padStart(4, '0') + '.png';
                    var filePath = path.join(exportDir, fileName);
                    fs.writeFileSync(filePath, base64Data, 'base64');
                    clipsData.push({
                        name: fileName,
                        path: filePath.replace(/\\/g, '/'),
                        start: step.start,
                        end: step.end,
                        wordIndex: step.startWordIdx,
                        isKeyword: !!step.isKeyword,
                        isVideo: false,
                        anim: buildMotionAnimDescriptor(params, !!step.isKeyword, item.chunkIdx)
                    });
                }
            }

            if (typeof onProgress === 'function') {
                onProgress('prepare', p + 1, planItems.length, maxWorkers, encodedDone);
            }
            // Micro-yield to CEP Chromium UI so progress text/bar updates smoothly without freezing Premiere
            if (p % 2 === 1) {
                await new Promise(function (resolve) { setTimeout(resolve, 0); });
            }
        }

        if (activePromises.length > 0) {
            await Promise.all(activePromises);
        }

        return {
            clipsData: clipsData,
            encodeJobs: encodeJobs,
            concurrencyUsed: maxWorkers,
            totalWords: totalWords,
            movCount: queuedMovTotal
        };
    }

    if (typeof window !== 'undefined' && window.g_captions_styled) {
        window.g_captions_styled.isImportantKeyword = isImportantKeyword;
        window.g_captions_styled.isTrueAtomicCompoundText = isTrueAtomicCompoundText;
        window.g_captions_styled.splitCaptionsToChunks = splitCaptionsToChunks;
        window.g_captions_styled.getCaptionRenderParams = getCaptionRenderParams;
        window.g_captions_styled.getEffectiveDisplayMode = getEffectiveDisplayMode;
        window.g_captions_styled.buildChunkHighlightSteps = buildChunkHighlightSteps;
        window.g_captions_styled.resolveChunkStepAtTime = resolveChunkStepAtTime;
        window.g_captions_styled.computeShapeAnimTransform = computeShapeAnimTransform;
        window.g_captions_styled.drawCaptionChunkOnContext = drawCaptionChunkOnContext;
        window.g_captions_styled.buildExportClipsForChunks = buildExportClipsForChunks;
        window.g_captions_styled.exportStyledCaptionsParallelStreaming = exportStyledCaptionsParallelStreaming;
        window.g_captions_styled.computeAdaptiveEncodeConcurrency = computeAdaptiveEncodeConcurrency;
        window.g_captions_styled.computeCropBandForExport = computeCropBandForExport;
        window.g_captions_styled.shouldChunkExportAnimatedMov = shouldChunkExportAnimatedMov;
        window.g_captions_styled.runEncodeJobsPool = runEncodeJobsPool;
        window.g_captions_styled.findExportFfmpeg = findExportFfmpeg;
    }

    // ── Persistent Add Captions settings (user's chosen look survives reloads and drives SUPER anyheroespro renders) ──
    var ADD_CAPTIONS_SETTINGS_KEY = 'anyheroespro_add_captions_settings_v1';
    var _saveSettingsTimer = null;
    function snapshotAddCaptionsSettings() {
        var snap = { v: 1, savedAt: Date.now(), activePreset: _activeCaptionPresetName || '', fields: {} };
        try {
            $('#tabAddCaptions').find('input, select').each(function () {
                var id = this.id;
                if (!id || /^value-|^input-upload|search|transcript-find/i.test(id)) return;
                if (this.type === 'file' || this.type === 'button') return;
                if (this.type === 'checkbox' || this.type === 'radio') {
                    if (this.type === 'radio' && !this.checked) return;
                    snap.fields[id] = { k: this.type, v: !!this.checked, n: this.name || '' };
                } else {
                    snap.fields[id] = { k: 'val', v: $(this).val() };
                }
            });
            if (window.caption_pickrs) {
                snap.pickrs = {};
                Object.keys(window.caption_pickrs).forEach(function (pk) {
                    try { snap.pickrs[pk] = window.caption_pickrs[pk].getColor().toHEXA().toString(); } catch (_) {}
                });
            }
        } catch (_) {}
        return snap;
    }
    function saveAddCaptionsSettings() {
        try {
            if (window.g_captions_styled && window.g_captions_styled._isRestoringSettings) return false;
            localStorage.setItem(ADD_CAPTIONS_SETTINGS_KEY, JSON.stringify(snapshotAddCaptionsSettings()));
            return true;
        } catch (_) { return false; }
    }
    function scheduleSaveAddCaptionsSettings() {
        if (_saveSettingsTimer) clearTimeout(_saveSettingsTimer);
        _saveSettingsTimer = setTimeout(saveAddCaptionsSettings, 400);
    }
    function restoreAddCaptionsSettings() {
        var raw = null;
        try { raw = localStorage.getItem(ADD_CAPTIONS_SETTINGS_KEY); } catch (_) {}
        if (!raw) return false;
        var snap; try { snap = JSON.parse(raw); } catch (_) { return false; }
        if (!snap || !snap.fields) return false;
        if (window.g_captions_styled) window.g_captions_styled._isRestoringSettings = true;
        try {
            Object.keys(snap.fields).forEach(function (id) {
                var f = snap.fields[id];
                var el = document.getElementById(id);
                if (!el) return;
                if (f.k === 'checkbox' || f.k === 'radio') {
                    el.checked = !!f.v;
                } else {
                    $(el).val(f.v);
                    var lbl = document.getElementById(id.replace(/^range-/, 'value-'));
                    if (lbl && lbl !== el) { $(lbl).val(f.v); }
                }
            });
            if (snap.pickrs && window.caption_pickrs) {
                Object.keys(snap.pickrs).forEach(function (pk) {
                    try { if (window.caption_pickrs[pk]) window.caption_pickrs[pk].setColor(snap.pickrs[pk], true); } catch (_) {}
                });
            }
            if (typeof snap.activePreset === 'string') {
                syncActivePresetButtonsUI(snap.activePreset);
            }
            syncAllCaptionAccordionPanels();
            try {
                document.dispatchEvent(new CustomEvent('anyheroes:preset-applied', {
                    detail: { presetName: snap.activePreset || '', params: getCaptionRenderParams() }
                }));
            } catch (_) {}
        } finally {
            if (window.g_captions_styled) window.g_captions_styled._isRestoringSettings = false;
        }
        return true;
    }

    /**
     * Headless, awaitable Add Captions render + timeline insert (used by SUPER anyheroespro 1-click and ANY HEROES #10).
     * Uses the user's saved Add Captions settings. Never alerts. Resolves { success, count, movCount, ms, insert }.
     * opts.targetSequenceName: abort (no timeline change) unless that sequence is the active one.
     */
    // 🎯 Before ANY render: lock captions to the timeline as it is NOW (user may have deleted/trimmed clips after the montage).
    async function _realignChunksToEditedTimelineBeforeRender(targetSequenceName) {
        if (typeof window.anyheroesproRealignCaptionsToEditedTimeline !== 'function') return null;
        try {
            var rr = await window.anyheroesproRealignCaptionsToEditedTimeline({ targetSequenceName: targetSequenceName || undefined, realignChunks: true, reason: 'add_captions_render' });
            if (rr && rr.success && rr.changed) {
                try { renderCaptionsPreview(); renderTranscriptEditor(); } catch (_) {}
            }
            return rr;
        } catch (eRe) {
            console.warn('[AddCaptions] realign before render failed:', eRe);
            return null;
        }
    }

    async function renderAndInsertStyledCaptionsHeadless(opts) {
        opts = opts || {};
        var t0 = Date.now();
        var realignInfo = (opts.skipRealign === true) ? null : await _realignChunksToEditedTimelineBeforeRender(opts.targetSequenceName);
        var chunks = (window.g_captions_styled.editedCaptions && window.g_captions_styled.editedCaptions.chunks) || [];
        if (!chunks.length) return { success: false, error: 'no_caption_chunks' };
        var cs = new CSInterface();
        var ev = function (script, ms) {
            return new Promise(function (resolve) {
                var done = false;
                var timer = setTimeout(function () { if (!done) { done = true; resolve('__TIMEOUT__'); } }, ms || 15000);
                try { cs.evalScript(script, function (r) { if (!done) { done = true; clearTimeout(timer); resolve(r); } }); } catch (e) { if (!done) { done = true; clearTimeout(timer); resolve('ERR ' + e.message); } }
            });
        };
        var metaRaw = await ev('(function(){try{var s=app.project.activeSequence;if(!s)return "";var tb=Number(s.timebase);return JSON.stringify({name:s.name,w:Number(s.frameSizeHorizontal)||1080,h:Number(s.frameSizeVertical)||1920,fps:tb>0?254016000000/tb:30});}catch(e){return "";}})()', 8000);
        var meta = null; try { meta = JSON.parse(metaRaw); } catch (_) {}
        if (!meta) return { success: false, error: 'no_active_sequence' };
        if (opts.targetSequenceName && meta.name !== opts.targetSequenceName) {
            return { success: false, error: 'active_sequence_mismatch', active: meta.name, expected: opts.targetSequenceName };
        }
        var params = Object.assign({}, getCaptionRenderParams(), opts.paramOverrides || {});
        var w = Math.round(meta.w) - (Math.round(meta.w) % 2), h = Math.round(meta.h) - (Math.round(meta.h) % 2);
        var minDim = Math.min(w, h);
        if (Math.abs(minDim - 1080) > 60) {
            var sc = minDim / 1080;
            params.font_size = Math.round((params.font_size || 64) * sc);
            params.box_offset = Math.round((params.box_offset || 20) * sc);
            params.box_offset_y = Math.round((params.box_offset_y || 14) * sc);
        }
        var fs = require('fs'), path = require('path'), os = require('os');
        var exportDir = path.join(os.tmpdir(), 'anyheroespro_captions_' + Date.now());
        fs.mkdirSync(exportDir, { recursive: true });
        var cv = document.createElement('canvas'); cv.width = w; cv.height = h; cv.dir = 'ltr';
        var ctx = cv.getContext('2d'); if ('direction' in ctx) ctx.direction = 'ltr';
        var built = await exportStyledCaptionsParallelStreaming(chunks, params, ctx, cv, exportDir, findExportFfmpeg(), opts.onProgress || null, { fps: Math.min(60, Math.round(meta.fps || 30)) });
        var binName = 'Anyheroespro_Captions_' + Date.now().toString().slice(-5);
        var insRaw = await ev('insertCaptionClipsBatch("' + binName + '", ' + JSON.stringify(JSON.stringify(built.clipsData)) + ')', opts.insertTimeoutMs || 600000);
        var ins = null; try { ins = JSON.parse(insRaw); } catch (_) {}
        try { updateCaptionsTempSizeUI(); } catch (_) {}
        return { success: !!(ins && ins.success), count: built.clipsData.length, movCount: built.movCount, workers: built.concurrencyUsed, ms: Date.now() - t0, insert: ins || insRaw, exportDir: exportDir, realign: realignInfo ? { changed: realignInfo.changed, dropped: (realignInfo.dropped || []).length, segments: realignInfo.stats && realignInfo.stats.segments, skipped: realignInfo.skipped ? realignInfo.reason : undefined } : null, params: { font_size: params.font_size, font_weight: params.font_weight, word_spacing: params.font_word_spacing, shadow: params.shadow, arabic_font: params.arabic_font } };
    }

    if (typeof window !== 'undefined' && window.g_captions_styled) {
        window.g_captions_styled.saveAddCaptionsSettings = saveAddCaptionsSettings;
        window.g_captions_styled.restoreAddCaptionsSettings = restoreAddCaptionsSettings;
        window.g_captions_styled.snapshotAddCaptionsSettings = snapshotAddCaptionsSettings;
        window.g_captions_styled.renderAndInsertStyledCaptionsHeadless = renderAndInsertStyledCaptionsHeadless;
        window.anyheroesproRenderAddCaptionsHeadless = renderAndInsertStyledCaptionsHeadless;
    }

    async function addStyledCaptionsToSequence() {
        var chunks = window.g_captions_styled.editedCaptions.chunks || [];
        if (chunks.length === 0) {
            alert('يرجى تفريغ الفيديو أو استيراد كابشن أولاً قبل التطبيق على التايم لاين!');
            return;
        }

        var hud = (typeof window !== 'undefined' && window.AnyheroesMasterProgress) ? window.AnyheroesMasterProgress : null;
        var $btn = $('#button-add-captions-graphics-go');
        var originalText = $btn.text();
        $btn.text('🎯 مطابقة الكابشن مع التايم لاين بعد تعديلاتك...').prop('disabled', true);
        if (hud) {
            hud.start('captions', 'full', {
                initialPercent: 8,
                stage: 1,
                expectedTotalSec: Math.max(5, Math.min(45, Math.round(chunks.length * 0.45) + 4)),
                headlineAr: 'مطابقة توقيت الكابشن مع تعديلات التايم لاين...',
                headlineEn: 'Aligning caption cues to edited Premiere timeline...',
                detailAr: 'فحص المقاطع المحذوفة أو المقصوصة لضمان تزامن 100% (' + chunks.length + ' جملة)',
                detailEn: 'Syncing ' + chunks.length + ' caption cues against active sequence cuts'
            });
        }
        var realignManual = await _realignChunksToEditedTimelineBeforeRender('');
        if (realignManual && realignManual.success && realignManual.changed) {
            console.log('[AddCaptions] realigned to edited timeline:', realignManual.stats && realignManual.stats.segments, 'dropped', (realignManual.dropped || []).length);
        }
        chunks = window.g_captions_styled.editedCaptions.chunks || chunks;
        $btn.text('⏳ جاري إنشاء الكابشن المتحرك وتطبيقه على التايم لاين...');

        try {
            var params = getCaptionRenderParams();
            var fs = require('fs');
            var path = require('path');
            var os = require('os');

            var exportDir = path.join(os.tmpdir(), 'anyheroespro_captions_' + Date.now());
            if (!fs.existsSync(exportDir)) {
                fs.mkdirSync(exportDir, { recursive: true });
            }

            if (hud) {
                hud.update('captions', {
                    percent: 18,
                    stage: 2,
                    headlineAr: 'فحص أبعاد السيكونس ومعدل الإطارات (FPS)...',
                    headlineEn: 'Probing active Premiere sequence resolution & frame rate...',
                    detailAr: 'تجهيز كانفس الرندر عالي الدقة ومسارات التشفير المتوازية',
                    detailEn: 'Preparing offscreen render canvas and parallel alpha encoders'
                });
            }

            var seqMeta = { w: 1080, h: 1920, fps: 30 };
            if (typeof CSInterface === 'function') {
                try {
                    var probeCs = new CSInterface();
                    var probed = await new Promise(function (resolve) {
                        var settled = false;
                        var timer = setTimeout(function () { if (!settled) { settled = true; resolve(null); } }, 600);
                        try {
                            probeCs.evalScript('(function(){try{var s=app.project.activeSequence;if(!s)return "";var tb=Number(s.timebase);var f=(tb>0)?(254016000000/tb):30;return JSON.stringify({w:Number(s.frameSizeHorizontal)||1080,h:Number(s.frameSizeVertical)||1920,fps:f});}catch(e){return "";}})()', function (raw) {
                                if (settled) return;
                                settled = true;
                                clearTimeout(timer);
                                try { resolve(raw ? JSON.parse(raw) : null); } catch (_) { resolve(null); }
                            });
                        } catch (_) {
                            if (!settled) { settled = true; clearTimeout(timer); resolve(null); }
                        }
                    });
                    if (probed && probed.w >= 320 && probed.h >= 320) {
                        seqMeta.w = Math.round(probed.w) - (Math.round(probed.w) % 2);
                        seqMeta.h = Math.round(probed.h) - (Math.round(probed.h) % 2);
                        if (probed.fps >= 15 && probed.fps <= 120) {
                            seqMeta.fps = probed.fps > 60 ? 60 : Math.round(probed.fps);
                        }
                    }
                } catch (_) {}
            }

            var renderParams = Object.assign({}, params);
            var minDim = Math.min(seqMeta.w, seqMeta.h);
            if (Math.abs(minDim - 1080) > 60) {
                var dimScale = minDim / 1080;
                renderParams.font_size = Math.round((params.font_size || 64) * dimScale);
                renderParams.box_offset = Math.round((params.box_offset || 20) * dimScale);
                renderParams.box_offset_y = Math.round((params.box_offset_y || 14) * dimScale);
            }

            var offscreenCanvas = document.createElement('canvas');
            offscreenCanvas.width = seqMeta.w;
            offscreenCanvas.height = seqMeta.h;
            offscreenCanvas.dir = 'ltr';
            var offCtx = offscreenCanvas.getContext('2d');
            if ('direction' in offCtx) {
                offCtx.direction = 'ltr';
            }

            var ffmpegPath = findExportFfmpeg();
            var tRenderStart = Date.now();
            var built = await exportStyledCaptionsParallelStreaming(chunks, renderParams, offCtx, offscreenCanvas, exportDir, ffmpegPath, function (stage, done, total, workersUsed, prepDone) {
                if (total > 0) {
                    var ratio = Math.max(0, Math.min(1, done / total));
                    var pct = Math.min(99, Math.round(ratio * 100));
                    if (stage === 'stream') {
                        $btn.text('⚡ تصدير بالتوازي (' + done + '/' + total + ' | ' + pct + '% | ' + workersUsed + ' عملية متوازية)...');
                        if (hud) {
                            hud.update('captions', {
                                percent: Math.min(84, 52 + Math.round(ratio * 32)),
                                stage: 4,
                                headlineAr: 'ضغط وتصدير مقاطع الشفافية بالتوازي (' + done + ' / ' + total + ')...',
                                headlineEn: 'Encoding transparent alpha clips in parallel (' + done + ' / ' + total + ')...',
                                detailAr: 'المحركات المتوازية النشطة: ' + (workersUsed || 1) + 'x FFmpeg · دقة ' + seqMeta.w + '×' + seqMeta.h + ' @ ' + seqMeta.fps + 'fps',
                                detailEn: 'Active workers: ' + (workersUsed || 1) + 'x FFmpeg · ' + seqMeta.w + '×' + seqMeta.h + ' @ ' + seqMeta.fps + 'fps'
                            });
                        }
                    } else {
                        $btn.text('⚡ تجهيز وبث الإطارات (' + done + '/' + total + ' | منجز ' + (prepDone || 0) + ' | ' + workersUsed + 'x)...');
                        if (hud) {
                            hud.update('captions', {
                                percent: Math.min(54, 24 + Math.round(ratio * 30)),
                                stage: 3,
                                headlineAr: 'رندر الشيب المتحرك والنص (' + done + ' / ' + total + ')...',
                                headlineEn: 'Rendering 3D moving pills & text frames (' + done + ' / ' + total + ')...',
                                detailAr: 'تم تجهيز ' + done + ' جملة | منجز التشفير: ' + (prepDone || 0) + ' | التوازي: ' + (workersUsed || 1) + 'x',
                                detailEn: 'Prepared ' + done + ' cues | encoded: ' + (prepDone || 0) + ' | concurrency: ' + (workersUsed || 1) + 'x'
                            });
                        }
                    }
                }
            }, { fps: seqMeta.fps });

            console.log('[AddCaptions Parallel Export] Done in ' + (Date.now() - tRenderStart) + 'ms | clips=' + built.clipsData.length + ' | workers=' + built.concurrencyUsed + ' | words=' + built.totalWords);
            $btn.text('⏳ جاري تركيب الكابشن على تايم لاين Premiere (' + built.clipsData.length + ' كليب)...');
            if (hud) {
                hud.update('captions', {
                    percent: 91,
                    stage: 5,
                    headlineAr: 'جاري استيراد وتركيب الكابشن على تايم لاين Premiere...',
                    headlineEn: 'Importing & placing styled captions onto Premiere timeline...',
                    detailAr: 'إدراج ' + built.clipsData.length + ' مقطع شفاف بتزامن صوتي بالمللي ثانية',
                    detailEn: 'Placing ' + built.clipsData.length + ' alpha caption clips onto active sequence'
                });
            }

            var clipsData = built.clipsData;

            // Call ExtendScript via CSInterface
            var csInterface = new CSInterface();
            var binName = 'Anyheroespro_Captions_' + Date.now().toString().slice(-4);
            var evalScriptStr = 'insertCaptionClipsBatch("' + binName + '", ' + JSON.stringify(JSON.stringify(clipsData)) + ')';

            csInterface.evalScript(evalScriptStr, function (res) {
                console.log('[ExtendScript Insert Result]', res);
                $btn.text('✅ تم تطبيق الكابشن المتحرك على التايم لاين بنجاح!').prop('disabled', false);
                if (hud) {
                    hud.complete('captions', {
                        headlineAr: 'اكتمل تطبيق الكابشن المتحرك على التايم لاين بنجاح 100% ✓',
                        headlineEn: 'Animated captions placed onto Premiere timeline 100% ✓',
                        detailAr: 'تم تركيب ' + clipsData.length + ' مقطع كابشن (' + built.totalWords + ' كلمة) في ' + ((Date.now() - tRenderStart) / 1000).toFixed(1) + ' ثانية',
                        detailEn: 'Placed ' + clipsData.length + ' caption clips (' + built.totalWords + ' words) in ' + ((Date.now() - tRenderStart) / 1000).toFixed(1) + 's'
                    });
                }
                setTimeout(function () { $btn.text(originalText); }, 3500);
                updateCaptionsTempSizeUI();
            });

        } catch (err) {
            console.error('[Add Styled Captions Error]', err);
            if (hud) hud.fail('captions', err && err.message ? err.message : String(err));
            alert('حدث خطأ أثناء تطبيق الكابشن: ' + err.message);
            $btn.text(originalText).prop('disabled', false);
        }
    }

    async function addCaptionsTrackToSequence() {
        var chunks = window.g_captions_styled.editedCaptions.chunks || [];
        if (chunks.length === 0) {
            alert('يرجى تفريغ الفيديو أو استيراد كابشن أولاً!');
            return;
        }

        var hud = (typeof window !== 'undefined' && window.AnyheroesMasterProgress) ? window.AnyheroesMasterProgress : null;
        try {
            if (hud) {
                hud.start('captions', 'subtitles', {
                    initialPercent: 20,
                    stage: 2,
                    expectedTotalSec: 4,
                    headlineAr: 'جاري تجهيز ملف SRT وإنشاء تراك الكابشن النصي...',
                    headlineEn: 'Building SRT and creating Premiere caption track...',
                    detailAr: 'تجهيز ' + chunks.length + ' سطر ترجمة متزامن مع السيكونس',
                    detailEn: 'Formatting ' + chunks.length + ' timed subtitle lines'
                });
            }
            var params = getCaptionRenderParams();
            var srtContent = generateSrtFromChunks(chunks, params);
            var fs = require('fs');
            var path = require('path');
            var os = require('os');

            var srtPath = path.join(os.tmpdir(), 'anyheroespro_track_' + Date.now() + '.srt');
            fs.writeFileSync(srtPath, srtContent, 'utf8');
            if (hud) {
                hud.update('captions', {
                    percent: 78,
                    stage: 5,
                    headlineAr: 'جاري إدراج تراك الكابشن داخل السيكونس النشط...',
                    headlineEn: 'Inserting caption track into active sequence...'
                });
            }

            var csInterface = new CSInterface();
            csInterface.evalScript('createCaptionTrack("' + srtPath.replace(/\\/g, '/') + '")', function (res) {
                if (hud) {
                    hud.complete('captions', {
                        headlineAr: 'تم إنشاء تراك الكابشن في السيكونس بنجاح 100% ✓',
                        headlineEn: 'Caption track created in active sequence 100% ✓'
                    });
                }
                alert('✅ تم إنشاء تراك الكابشن في السيكونس بنجاح!');
                updateCaptionsTempSizeUI();
            });
        } catch (e) {
            console.error('[Add Captions Track Error]', e);
            if (hud) hud.fail('captions', e && e.message ? e.message : String(e));
            alert('خطأ: ' + e.message);
        }
    }

    function generateSrtFromChunks(chunks, params) {
        params = params || getCaptionRenderParams();
        var out = '';
        chunks.forEach(function (c, idx) {
            out += (idx + 1) + '\n';
            out += formatTimeSRT(c.start) + ' --> ' + formatTimeSRT(c.end) + '\n';
            var displayText = '';
            if (!params.is_all_green && c.words && c.words.length > 0) {
                displayText = c.words.map(function (w) {
                    var clean = maskCaptionWordIfBlocked((w.text || '').replace(/<[^>]+>/g, '').trim(), params);
                    if (w.important) {
                        return '<font color="#FD7D00">' + clean + '</font>';
                    }
                    return clean;
                }).join(' ');
            } else if (!params.is_all_green && c.important) {
                var clean = (c.text || '').replace(/<[^>]+>/g, '').trim().split(/\s+/).map(function (tok) { return maskCaptionWordIfBlocked(tok, params); }).join(' ');
                displayText = '<font color="#FD7D00">' + clean + '</font>';
            } else {
                displayText = (c.text || '').replace(/<[^>]+>/g, '').trim().split(/\s+/).map(function (tok) { return maskCaptionWordIfBlocked(tok, params); }).join(' ');
            }
            out += displayText + '\n\n';
        });
        return out;
    }

    function formatTimeSRT(seconds) {
        var d = new Date(seconds * 1000);
        var hh = String(Math.floor(seconds / 3600)).padStart(2, '0');
        var mm = String(d.getUTCMinutes()).padStart(2, '0');
        var ss = String(d.getUTCSeconds()).padStart(2, '0');
        var ms = String(d.getUTCMilliseconds()).padStart(3, '0');
        return hh + ':' + mm + ':' + ss + ',' + ms;
    }

    function formatSeconds(seconds) {
        var s = Math.floor(seconds);
        var m = Math.floor(s / 60);
        s = s % 60;
        return String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
    }

    function escapeHtml(str) {
        if (!str) return '';
        return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    }

    function exportSrt() {
        var chunks = window.g_captions_styled.editedCaptions.chunks || [];
        if (chunks.length === 0) return alert('لا يوجد كابشن للتصدير');
        var srt = generateSrtFromChunks(chunks, getCaptionRenderParams());
        downloadFile(srt, 'captions.srt', 'text/plain');
    }

    function exportVtt() {
        var chunks = window.g_captions_styled.editedCaptions.chunks || [];
        if (chunks.length === 0) return alert('لا يوجد كابشن للتصدير');
        var vtt = 'WEBVTT\n\n' + generateSrtFromChunks(chunks, getCaptionRenderParams()).replace(/,/g, '.');
        downloadFile(vtt, 'captions.vtt', 'text/vtt');
    }

    function exportTxt() {
        var chunks = window.g_captions_styled.editedCaptions.chunks || [];
        if (chunks.length === 0) return alert('لا يوجد كابشن للتصدير');
        var txt = chunks.map(function (c) { return c.text; }).join('\n');
        downloadFile(txt, 'captions.txt', 'text/plain');
    }

    function downloadFile(content, fileName, mimeType) {
        var blob = new Blob([content], { type: mimeType });
        var url = URL.createObjectURL(blob);
        var a = document.createElement('a');
        a.href = url;
        a.download = fileName;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    }

    // ── 13. UI Wireup & Event Listeners ──
    function setupEventListeners() {
        // Keyword Display Mode Radio Change (Requirement 1 & 3)
        $('input[name="radio-captions-keyword-mode"]').off('change').on('change', function () {
            var mode = $(this).val();
            var params = getCaptionRenderParams();
            if (mode === 'all_green') {
                $('#container-keyword-box-styling').css({ opacity: '0.45', pointerEvents: 'none' });
            } else {
                $('#container-keyword-box-styling').css({ opacity: '1.0', pointerEvents: 'auto' });
            }
            repartitionEditedChunks(params);
        });

        // Detect Words (AI Keywords) Button
        $('.caption-graphics-emphasize-words-detect').off('click').on('click', function () {
            var $btn = $(this);
            var $working = $btn.find('.caption-graphics-emphasize-words-detect-working');
            var $main = $btn.find('.caption-graphics-emphasize-words-detect-main');

            $working.removeClass('hidden');
            $main.addClass('hidden');

            setTimeout(function () {
                var chunks = (window.g_captions_styled && window.g_captions_styled.editedCaptions && window.g_captions_styled.editedCaptions.chunks) || [];
                var countDetected = 0;

                chunks.forEach(function (chunk) {
                    if (chunk.words && chunk.words.length > 0) {
                        chunk.words.forEach(function (w) {
                            var clean = (w.text || '').replace(/<[^>]+>/g, '').trim();
                            if (isImportantKeyword(clean, chunk.text)) {
                                w.important = true;
                                countDetected++;
                            }
                        });
                        chunk.important = chunk.words.some(function (w) { return !!w.important; });
                    } else if (chunk.text) {
                        if (isImportantKeyword(chunk.text, chunk.text)) {
                            chunk.important = true;
                            countDetected++;
                        }
                    }
                });

                var params = getCaptionRenderParams();
                if (!params.is_all_green) {
                    window.g_captions_styled.editedCaptions.chunks = ensureKeywordIsolationOnChunks(window.g_captions_styled.editedCaptions.chunks, params);
                }
                syncAddCaptionsChoreographyBackToMaster();

                window.g_captions_styled.pushHistory();
                renderCaptionsPreview();
                renderTranscriptEditor();

                $working.addClass('hidden');
                $main.removeClass('hidden');
            }, 100);
        });

        // Clear Keywords Button
        $('.caption-graphics-emphasize-words-clear').off('click').on('click', function () {
            var chunks = (window.g_captions_styled && window.g_captions_styled.editedCaptions && window.g_captions_styled.editedCaptions.chunks) || [];
            chunks.forEach(function (chunk) {
                if (chunk.words) {
                    chunk.words.forEach(function (w) {
                        w.important = false;
                    });
                }
                chunk.important = false;
            });
            syncAddCaptionsChoreographyBackToMaster();
            window.g_captions_styled.pushHistory();
            renderCaptionsPreview();
            renderTranscriptEditor();
        });

        // Emphasize words toggle checkbox sync
        var syncEmphasizeToggleState = function (isChecked, triggerRepartition) {
            $('#edit-transcript-emphasize-words, #checkbox-captions-graphics-emphasize').prop('checked', isChecked);
            if (isChecked) {
                $('#edit-transcript-emphasize-words-advanced, #emphasize-advanced').removeClass('hidden');
                if (triggerRepartition) {
                    $('#radio-captions-keyword-orange').prop('checked', true).trigger('change');
                }
            } else {
                $('#edit-transcript-emphasize-words-advanced, #emphasize-advanced').addClass('hidden');
                if (triggerRepartition) {
                    $('#radio-captions-keyword-green').prop('checked', true).trigger('change');
                }
            }
        };
        $('#edit-transcript-emphasize-words, #checkbox-captions-graphics-emphasize').off('change.empSync').on('change.empSync', function () {
            syncEmphasizeToggleState($(this).is(':checked'), true);
        });
        syncEmphasizeToggleState($('#edit-transcript-emphasize-words').is(':checked') || $('#checkbox-captions-graphics-emphasize').is(':checked'), false);

        // Feature Accordion & Sub-animation Advanced Panels
        var featurePanelMap = {
            '#checkbox-captions-graphics-profanity': '#graphics-profanity-advanced',
            '#checkbox-captions-graphics-outline': '#outline-advanced',
            '#checkbox-captions-graphics-box': '#box-advanced',
            '#checkbox-captions-graphics-shadow': '#shadow-advanced',
            '#checkbox-captions-graphics-emojis': '#emojis-advanced',
            '#checkbox-captions-graphics-wiggle': '#captions-graphics-wiggle-advanced',
            '#checkbox-captions-graphics-tilt': '#captions-graphics-tilt-advanced',
            '#checkbox-captions-graphics-animation': '#animation-advanced',
            '#checkbox-captions-graphics-multiline': '#multiline-advanced',
            '#checkbox-captions-graphics-line-breaks': '#line-breaks-advanced',
            '#checkbox-captions-graphics-timing': '#timing-advanced',
            '#checkbox-captions-graphics-formatting': '#formatting-advanced',
            '#checkbox-captions-graphics-animation-reveal': '#animation-reveal-advanced',
            '#checkbox-captions-graphics-animation-highlight': '#animation-highlight-advanced',
            '#checkbox-captions-graphics-animation-glow': '#animation-glow-advanced',
            '#checkbox-captions-graphics-animation-stroke-highlight': '#animation-highlight-stroke-advanced',
            '#checkbox-captions-graphics-animation-underline': '#animation-underline-advanced',
            '#checkbox-captions-graphics-animation-box': '#animation-box-advanced',
            '#checkbox-captions-graphics-animation-fade-with-audio': '#animation-fade-with-audio-advanced'
        };
        Object.keys(featurePanelMap).forEach(function (cbSel) {
            var panelSel = featurePanelMap[cbSel];
            var syncPanel = function () {
                $(panelSel).toggleClass('hidden', !$(cbSel).is(':checked'));
            };
            $(cbSel).off('change.panelToggle').on('change.panelToggle', function () {
                syncPanel();
                if (/wiggle|animation-box|animation-pop|animation-box-pop/i.test(cbSel)) {
                    triggerPreviewShapePulse();
                }
            });
            syncPanel();
        });

        // Profanity Mute / Bleep Sample Row Sync
        var syncBleepSampleRow = function () {
            var isBleep = ($('#select-captions-graphics-profanity-mute-bleep').val() === 'bleep');
            $('#captions-graphics-profanity-bleep-sample').toggleClass('hidden', !isBleep);
            $('.profanity-list-status-fetching, .profanity-list-status-failed').addClass('hidden');
        };
        $('#select-captions-graphics-profanity-mute-bleep').off('change.bleepSync').on('change.bleepSync', function () {
            syncBleepSampleRow();
            renderCaptionsPreview();
        });
        syncBleepSampleRow();

        $('#checkbox-captions-graphics-animation-box-pop, #checkbox-captions-graphics-animation-pop, #checkbox-captions-keyword-glow').off('change.shapePulse').on('change.shapePulse', function () {
            triggerPreviewShapePulse();
        });

        // Max Words Per Line Change: Live re-partition
        $('#range-captions-graphics-max-words-per-line').off('change').on('change', function () {
            repartitionEditedChunks();
        });

        // Expose pure helpers on g_captions_styled for automated verification
        function getChoreographyHitsFromEditedChunks(masterProfile) {
            var chunks = (window.g_captions_styled && window.g_captions_styled.editedCaptions && window.g_captions_styled.editedCaptions.chunks) || [];
            if (typeof window !== 'undefined' && typeof window.buildChoreographyHitsFromCaptions === 'function') {
                return window.buildChoreographyHitsFromCaptions(chunks, masterProfile || 'anyheroespro_master_1');
            }
            var hits = [];
            for (var i = 0; i < chunks.length; i++) {
                var c = chunks[i];
                if (!c || !c.important) continue;
                var k = hits.length;
                var st = Math.round((Number(c.start) || 0) * 1000) / 1000;
                var en = Math.round((Number(c.end) || (st + 0.35)) * 1000) / 1000;
                hits.push({
                    id: c.choreographyHitId || ('hit_' + (k + 1)),
                    captionIndex: i,
                    time: st,
                    start: st,
                    end: en,
                    word: c.text,
                    text: c.text,
                    full_phrase: c.text,
                    action: c.choreographyAction || ((k % 2 === 0) ? 'zoom_in' : 'zoom_out'),
                    flashShine: true,
                    sfx: c.choreographySfx || ((k % 2 === 0) ? 'keyword' : 'whoosh'),
                    captionColor: '#FD7D00'
                });
            }
            return hits;
        }

        function syncAddCaptionsChoreographyBackToMaster() {
            try {
                var chunks = (window.g_captions_styled && window.g_captions_styled.editedCaptions && window.g_captions_styled.editedCaptions.chunks) || [];
                if (chunks.length === 0) return null;
                var syncedCaps = chunks.map(function (c, idx) {
                    var isImp = Boolean(c.important || (Array.isArray(c.words) && c.words.some(function (w) { return !!w.important; })));
                    return {
                        id: idx + 1,
                        text: c.text,
                        start: Number(c.start) || 0,
                        end: Number(c.end) || 0,
                        words: Array.isArray(c.words) ? c.words.map(function (w) { return Object.assign({}, w); }) : [],
                        important: isImp,
                        hotKeyword: isImp,
                        isAtomicCompound: Boolean(c.isAtomicCompound || isImp),
                        smartRulesOption5: true,
                        choreographyManaged: true,
                        choreographyMasterHit: Boolean(c.choreographyMasterHit),
                        choreographyShine: isImp
                    };
                });
                var hits = (typeof window !== 'undefined' && typeof window.buildChoreographyHitsFromCaptions === 'function')
                    ? window.buildChoreographyHitsFromCaptions(syncedCaps, 'anyheroespro_master_1')
                    : getChoreographyHitsFromEditedChunks('anyheroespro_master_1');
                var payload = {
                    captions: syncedCaps,
                    choreographyHits: hits,
                    masterProfile: 'anyheroespro_master_1',
                    source: 'addCaptionsTab',
                    updatedAt: Date.now()
                };
                var stRef = (typeof _state !== 'undefined' && _state) ? _state : ((typeof window !== 'undefined' && window._state) ? window._state : null);
                if (stRef) {
                    stRef.postMontageChoreography = payload;
                    stRef.currentCaptions = syncedCaps;
                    if (stRef.superAnyheroesproFinalCaptionsReady) {
                        stRef.superAnyheroesproReorderedCaptions = syncedCaps;
                        stRef.superAnyheroesproMontageUpdatedAt = Date.now();
                    }
                }
                if (typeof window !== 'undefined' && window.AnyheroesproSharedState) {
                    if (typeof window.AnyheroesproSharedState.setMasterChoreography === 'function') {
                        window.AnyheroesproSharedState.setMasterChoreography(payload);
                    }
                    if (typeof window.AnyheroesproSharedState.setCaptions === 'function') {
                        window.AnyheroesproSharedState.setCaptions(syncedCaps, {
                            source: 'addCaptionsTab',
                            overwriteManualEdits: true,
                            isPostMontage: Boolean(stRef && stRef.superAnyheroesproFinalCaptionsReady)
                        });
                    }
                }
                return payload;
            } catch (errSyncBack) {
                console.warn('[syncAddCaptionsChoreographyBackToMaster]', errSyncBack);
                return null;
            }
        }

        if (window.g_captions_styled) {
            window.g_captions_styled.isImportantKeyword = isImportantKeyword;
            window.g_captions_styled.maskCaptionWordIfBlocked = maskCaptionWordIfBlocked;
            window.g_captions_styled.isTrueAtomicCompoundText = isTrueAtomicCompoundText;
            window.g_captions_styled.splitCaptionsToChunks = splitCaptionsToChunks;
            window.g_captions_styled.getCaptionRenderParams = getCaptionRenderParams;
            window.g_captions_styled.getEffectiveDisplayMode = getEffectiveDisplayMode;
            window.g_captions_styled.applyCaptionPreset = applyCaptionPreset;
            window.g_captions_styled.syncActivePresetButtonsUI = syncActivePresetButtonsUI;
            window.g_captions_styled.buildCurrentPresetSettingsSnapshot = buildCurrentPresetSettingsSnapshot;
            window.g_captions_styled.buildChunkHighlightSteps = buildChunkHighlightSteps;
            window.g_captions_styled.resolveChunkStepAtTime = resolveChunkStepAtTime;
            window.g_captions_styled.computeShapeAnimTransform = computeShapeAnimTransform;
            window.g_captions_styled.drawCaptionChunkOnContext = drawCaptionChunkOnContext;
            window.g_captions_styled.buildExportClipsForChunks = buildExportClipsForChunks;
            window.g_captions_styled.exportStyledCaptionsParallelStreaming = exportStyledCaptionsParallelStreaming;
            window.g_captions_styled.computeAdaptiveEncodeConcurrency = computeAdaptiveEncodeConcurrency;
            window.g_captions_styled.computeCropBandForExport = computeCropBandForExport;
            window.g_captions_styled.shouldChunkExportAnimatedMov = shouldChunkExportAnimatedMov;
            window.g_captions_styled.runEncodeJobsPool = runEncodeJobsPool;
            window.g_captions_styled.getChoreographyHitsFromEditedChunks = getChoreographyHitsFromEditedChunks;
            window.g_captions_styled.syncAddCaptionsChoreographyBackToMaster = syncAddCaptionsChoreographyBackToMaster;
            window.g_captions_styled.renderCaptionsPreview = renderCaptionsPreview;
            window.g_captions_styled.renderTranscriptEditor = renderTranscriptEditor;
            window.g_captions_styled.triggerPreviewShapePulse = triggerPreviewShapePulse;
        }

        // Range & Checkbox Inputs: Live re-render + persist the user's Add Captions settings (so SUPER anyheroespro / ANY HEROES
        // and every future session render with exactly what the user configured: font, size 70, weight, spacing, shadow...)
        $('#tabAddCaptions input, #tabAddCaptions select').on('input change', function () {
            if (_isApplyingPresetBatch) return;
            renderCaptionsPreview();
            scheduleSaveAddCaptionsSettings();
        });

        // Sliders value label reflection & bidirectional sync
        $('#tabAddCaptions input[type="range"]').on('input', function () {
            var val = $(this).val();
            var id = $(this).attr('id');
            if (id) {
                var labelId = id.replace('range-', 'value-');
                $('#' + labelId).val(val).text(val);
            }
        });

        $('#tabAddCaptions input[id^="value-captions-"]').on('input change', function () {
            var val = $(this).val();
            var id = $(this).attr('id');
            if (id) {
                var rangeId = id.replace('value-', 'range-');
                $('#' + rangeId).val(val);
                renderCaptionsPreview();
            }
        });

        // Play / Stop Controls
        $('#button-captions-preview-transcript-play').off('click').on('click', function () {
            startPreviewPlayback();
        });

        $('#button-captions-preview-transcript-stop').off('click').on('click', function () {
            stopPreviewPlayback();
        });

        // Update frame button
        $('#button-captions-graphics-update-frame').off('click').on('click', function () {
            renderCaptionsPreview();
        });

        // Playhead Progress Slider Scrubbing
        $('#range-captions-preview-transcript-progress').off('input').on('input', function () {
            stopPreviewPlayback();
            var idx = parseInt($(this).val(), 10);
            var chunks = window.g_captions_styled.editedCaptions.chunks || [];
            if (chunks[idx]) {
                var totalDur = chunks[chunks.length - 1].end || 1;
                var pct = (chunks[idx].start / totalDur) * 100;
                $('#range-captions-preview-transcript-progress-fill').css('width', pct + '%');
                $('#range-captions-preview-transcript-progress-thumb').css('left', pct + '%');
                $('#captions-preview-time-display').text(formatSeconds(chunks[idx].start) + ' / ' + formatSeconds(totalDur));
            }
            renderCaptionsPreview(idx, 0);
            renderTranscriptEditor();
        });

        // STYLED / TEXT-ONLY Switcher
        $('#tabAddCaptions .menu-open[target-menu="captions-result-text"]').on('click', function () {
            $('[menu-name="captions-result-graphics"]').addClass('hidden');
            $('[menu-name="captions-result-text"]').removeClass('hidden');
        });

        $('#tabAddCaptions .menu-open[target-menu="captions-result-graphics"]').on('click', function () {
            $('[menu-name="captions-result-text"]').addClass('hidden');
            $('[menu-name="captions-result-graphics-add-preset"]').addClass('hidden');
            $('[menu-name="captions-result-graphics-edit-presets"]').addClass('hidden');
            $('[menu-name="captions-result-graphics"]').removeClass('hidden');
            renderCaptionsPreview();
        });

        // Custom User Presets Persistence
        var CUSTOM_PRESETS_KEY = 'anyheroespro_custom_caption_presets_v1';
        var defaultPresetNames = DEFAULT_PRESETS.map(function (dp) { return dp.name; });
        function loadSavedCustomPresets() {
            try {
                var raw = localStorage.getItem(CUSTOM_PRESETS_KEY);
                if (!raw) return;
                var list = JSON.parse(raw);
                if (!Array.isArray(list)) return;
                list.forEach(function (cp) {
                    if (!cp || !cp.name || !cp.settings || typeof cp.settings !== 'object') return;
                    var idx = window.caption_presets.findIndex(function (p) { return p.name === cp.name; });
                    if (idx >= 0) window.caption_presets[idx].settings = cp.settings;
                    else window.caption_presets.push({ name: cp.name, settings: cp.settings, custom: true });
                });
            } catch (_) {}
        }
        function saveCustomPresetsToStorage() {
            try {
                var customs = window.caption_presets.filter(function (p) {
                    return p && p.name && defaultPresetNames.indexOf(p.name) === -1;
                }).map(function (p) {
                    return { name: p.name, settings: p.settings, custom: true };
                });
                localStorage.setItem(CUSTOM_PRESETS_KEY, JSON.stringify(customs));
            } catch (_) {}
        }
        function renderEditPresetsList() {
            var listEl = document.getElementById('captions-edit-list');
            if (!listEl) return;
            var customs = window.caption_presets.filter(function (p) {
                return p && p.name && defaultPresetNames.indexOf(p.name) === -1;
            });
            if (customs.length === 0) {
                listEl.innerHTML = '<div class="text-xs text-shorts-200 py-3 text-center">لا توجد قوالب مخصصة محفوظة بعد. اضغط (+) لحفظ تنسيقك الحالي كقالب مستقل.</div>';
                return;
            }
            var html = '<div class="flex flex-col gap-2 py-2">';
            customs.forEach(function (cp) {
                html += '<div class="flex items-center justify-between rounded-lg border border-shorts-500 bg-shorts-600 px-3 py-2">';
                html += '<span class="text-xs font-semibold text-white">' + escapeHtml(cp.name) + '</span>';
                html += '<div class="flex items-center gap-2">';
                html += '<button type="button" class="btn-apply-custom-preset rounded-md bg-shorts-500 px-2.5 py-1 text-xs text-white hover:bg-shorts-400" data-preset="' + escapeHtml(cp.name) + '">تطبيق</button>';
                html += '<button type="button" class="btn-delete-custom-preset rounded-md bg-red-800/80 px-2.5 py-1 text-xs text-white hover:bg-red-700" data-preset="' + escapeHtml(cp.name) + '">حذف</button>';
                html += '</div></div>';
            });
            html += '</div>';
            listEl.innerHTML = html;

            $(listEl).find('.btn-apply-custom-preset').off('click').on('click', function () {
                var targetName = $(this).data('preset');
                applyCaptionPreset(targetName);
                $('[menu-name="captions-result-graphics-edit-presets"]').addClass('hidden');
                $('[menu-name="captions-result-graphics"]').removeClass('hidden');
            });
            $(listEl).find('.btn-delete-custom-preset').off('click').on('click', function () {
                var delName = $(this).data('preset');
                window.caption_presets = window.caption_presets.filter(function (p) { return p.name !== delName; });
                if (_activeCaptionPresetName === delName) {
                    _activeCaptionPresetName = DEFAULT_PRESETS[0].name;
                }
                saveCustomPresetsToStorage();
                renderPresetButtons();
                renderEditPresetsList();
            });
        }
        loadSavedCustomPresets();
        renderPresetButtons();

        // Save & Edit Preset Menu Openers
        $('#tabAddCaptions .menu-open[target-menu="captions-result-graphics-add-preset"]').off('click').on('click', function () {
            $('[menu-name="captions-result-graphics"]').addClass('hidden');
            $('[menu-name="captions-result-graphics-edit-presets"]').addClass('hidden');
            $('[menu-name="captions-result-graphics-add-preset"]').removeClass('hidden');
        });

        $('#tabAddCaptions .menu-open[target-menu="captions-result-graphics-edit-presets"]').off('click').on('click', function () {
            renderEditPresetsList();
            $('[menu-name="captions-result-graphics"]').addClass('hidden');
            $('[menu-name="captions-result-graphics-add-preset"]').addClass('hidden');
            $('[menu-name="captions-result-graphics-edit-presets"]').removeClass('hidden');
        });

        $('#button-new-graphics-captions-preset-save').off('click').on('click', function () {
            var name = ($('#new-graphics-captions-preset-name').val() || '').trim();
            if (!name) return alert('أدخل اسماً للقالب');
            var snapshot = buildCurrentPresetSettingsSnapshot();
            var existingIdx = window.caption_presets.findIndex(function (p) { return p.name === name; });
            if (existingIdx >= 0) {
                window.caption_presets[existingIdx].settings = snapshot;
            } else {
                window.caption_presets.push({
                    name: name,
                    settings: snapshot,
                    custom: true
                });
            }
            _activeCaptionPresetName = name;
            saveCustomPresetsToStorage();
            renderPresetButtons();
            $('#new-graphics-captions-preset-name').val('');
            $('[menu-name="captions-result-graphics-add-preset"]').addClass('hidden');
            $('[menu-name="captions-result-graphics"]').removeClass('hidden');
            alert('✅ تم حفظ القالب "' + name + '" بنجاح!');
        });

        // Reset X & Reset Y
        $('#button-captions-graphics-horizontal-position-reset').on('click', function () {
            $('#range-captions-graphics-horizontal-position').val(50).trigger('input');
        });

        $('#button-captions-graphics-vertical-position-reset').on('click', function () {
            $('#range-captions-graphics-vertical-position').val(66).trigger('input');
        });

        // Canvas Repositioning (Mouse Drag)
        var canvas = document.getElementById('captions-canvas-container-canvas');
        if (canvas) {
            var isDragging = false;
            canvas.addEventListener('mousedown', function (e) {
                isDragging = true;
            });
            window.addEventListener('mouseup', function () {
                isDragging = false;
            });
            canvas.addEventListener('mousemove', function (e) {
                if (!isDragging) return;
                var rect = canvas.getBoundingClientRect();
                var normX = Math.round(((e.clientX - rect.left) / rect.width) * 100);
                var normY = Math.round(((e.clientY - rect.top) / rect.height) * 100);
                normX = Math.max(5, Math.min(95, normX));
                normY = Math.max(5, Math.min(95, normY));
                $('#range-captions-graphics-horizontal-position').val(normX).trigger('input');
                $('#range-captions-graphics-vertical-position').val(normY).trigger('input');
                renderCaptionsPreview();
            });
        }

        // Undo & Redo Handlers
        $('#captions-graphics-undo-button').off('click').on('click', function () {
            window.g_captions_styled.loadPreviousEditedCaptions();
        });
        $('#captions-graphics-redo-button').off('click').on('click', function () {
            window.g_captions_styled.loadNextEditedCaptions();
        });

        // Reset Edits Button
        $('#button-captions-graphics-review-transcript-reset').off('click').on('click', function () {
            if (!window.g_captions_styled.originalCaptions) return;
            if (!confirm('هل تريد استعادة النص الأصلي وإلغاء جميع التعديلات؟')) return;
            var params = getCaptionRenderParams();
            window.g_captions_styled.editedCaptions.chunks = splitCaptionsToChunks(window.g_captions_styled.originalCaptions, params);
            window.g_captions_styled.pushHistory();
            renderCaptionsPreview(0, 0);
            renderTranscriptEditor();
        });

        // Copy Full Transcript to Clipboard
        $('#button-captions-graphics-copy-to-clipboard, .button-captions-graphics-copy-to-clipboard').off('click').on('click', function () {
            var chunks = window.g_captions_styled.editedCaptions.chunks || [];
            if (chunks.length === 0) return alert('لا يوجد نص لنسخه');
            var fullText = chunks.map(function (c) { return c.text; }).join('\n');
            if (navigator.clipboard && navigator.clipboard.writeText) {
                navigator.clipboard.writeText(fullText).then(function () {
                    alert('📋 تم نسخ النص بالكامل إلى الحافظة بنجاح!');
                }).catch(function () {
                    copyFallbackText(fullText);
                });
            } else {
                copyFallbackText(fullText);
            }
        });

        function copyFallbackText(text) {
            var ta = document.createElement('textarea');
            ta.value = text;
            ta.style.position = 'fixed';
            ta.style.left = '-9999px';
            document.body.appendChild(ta);
            ta.select();
            document.execCommand('copy');
            document.body.removeChild(ta);
            alert('📋 تم نسخ النص بالكامل إلى الحافظة بنجاح!');
        }

        // ── Find and Replace Controller ──
        var g_findReplaceMatches = [];
        var g_findReplaceIndex = -1;

        function escapeRegexStr(str) {
            return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        }

        function runTranscriptFind() {
            var query = ($('#modal-captions-find-input').val() || '').trim().toLowerCase();
            g_findReplaceMatches = [];
            g_findReplaceIndex = -1;

            var chunks = window.g_captions_styled.editedCaptions.chunks || [];
            if (!query || chunks.length === 0) {
                $('#modal-captions-find-count').text('');
                $('#button-modal-captions-find-replace, #button-modal-captions-find-replace-all, #button-modal-captions-find-prev, #button-modal-captions-find-next').prop('disabled', true);
                return;
            }

            chunks.forEach(function (c, cIdx) {
                if (c.words) {
                    c.words.forEach(function (w, wIdx) {
                        if ((w.text || '').toLowerCase().indexOf(query) !== -1) {
                            g_findReplaceMatches.push({ chunkIndex: cIdx, wordIndex: wIdx });
                        }
                    });
                }
            });

            var total = g_findReplaceMatches.length;
            if (total > 0) {
                g_findReplaceIndex = 0;
                $('#modal-captions-find-count').text((g_findReplaceIndex + 1) + ' / ' + total);
                $('#button-modal-captions-find-replace, #button-modal-captions-find-replace-all, #button-modal-captions-find-prev, #button-modal-captions-find-next').prop('disabled', false);
                jumpToTranscriptMatch();
            } else {
                $('#modal-captions-find-count').text('0 matches');
                $('#button-modal-captions-find-replace, #button-modal-captions-find-replace-all, #button-modal-captions-find-prev, #button-modal-captions-find-next').prop('disabled', true);
            }
        }

        function jumpToTranscriptMatch() {
            if (g_findReplaceIndex < 0 || g_findReplaceIndex >= g_findReplaceMatches.length) return;
            var m = g_findReplaceMatches[g_findReplaceIndex];
            window.g_captions_styled.focusedCaptionChunkIndex = m.chunkIndex;
            window.g_captions_styled.focusedCaptionWordIndex = m.wordIndex;

            renderCaptionsPreview(m.chunkIndex, m.wordIndex);
            renderTranscriptEditor();

            var $badge = $('.caption-word-badge[data-chunk-index="' + m.chunkIndex + '"][data-word-index="' + m.wordIndex + '"]');
            if ($badge.length > 0) {
                $badge.addClass('ring-4 ring-yellow-400');
                if ($badge[0].scrollIntoView) {
                    $badge[0].scrollIntoView({ behavior: 'smooth', block: 'center' });
                }
            }
        }

        $('#button-captions-find-replace').off('click').on('click', function () {
            var $modal = $('#modal-captions-find-replace');
            $modal.toggleClass('hidden');
            if (!$modal.hasClass('hidden')) {
                $('#modal-captions-find-input').focus();
                runTranscriptFind();
            }
        });

        $('#button-close-modal-captions-find-replace').off('click').on('click', function () {
            $('#modal-captions-find-replace').addClass('hidden');
        });

        $('#modal-captions-find-input').off('input').on('input', function () {
            runTranscriptFind();
        });

        $('#button-modal-captions-find-next').off('click').on('click', function () {
            if (g_findReplaceMatches.length === 0) return;
            g_findReplaceIndex = (g_findReplaceIndex + 1) % g_findReplaceMatches.length;
            $('#modal-captions-find-count').text((g_findReplaceIndex + 1) + ' / ' + g_findReplaceMatches.length);
            jumpToTranscriptMatch();
        });

        $('#button-modal-captions-find-prev').off('click').on('click', function () {
            if (g_findReplaceMatches.length === 0) return;
            g_findReplaceIndex = (g_findReplaceIndex - 1 + g_findReplaceMatches.length) % g_findReplaceMatches.length;
            $('#modal-captions-find-count').text((g_findReplaceIndex + 1) + ' / ' + g_findReplaceMatches.length);
            jumpToTranscriptMatch();
        });

        $('#button-modal-captions-find-replace').off('click').on('click', function () {
            if (g_findReplaceIndex < 0 || g_findReplaceIndex >= g_findReplaceMatches.length) return;
            var m = g_findReplaceMatches[g_findReplaceIndex];
            var query = ($('#modal-captions-find-input').val() || '').trim();
            var repl = $('#modal-captions-replace-input').val() || '';

            var chunk = window.g_captions_styled.editedCaptions.chunks[m.chunkIndex];
            if (chunk && chunk.words && chunk.words[m.wordIndex]) {
                var reg = new RegExp(escapeRegexStr(query), 'i');
                chunk.words[m.wordIndex].text = chunk.words[m.wordIndex].text.replace(reg, repl);
                chunk.text = chunk.words.map(function (w) { return w.text; }).join(' ');
                window.g_captions_styled.pushHistory();
                runTranscriptFind();
            }
        });

        $('#button-modal-captions-find-replace-all').off('click').on('click', function () {
            var query = ($('#modal-captions-find-input').val() || '').trim();
            var repl = $('#modal-captions-replace-input').val() || '';
            if (!query) return;

            var chunks = window.g_captions_styled.editedCaptions.chunks || [];
            var reg = new RegExp(escapeRegexStr(query), 'gi');
            var changed = false;

            chunks.forEach(function (c) {
                if (c.words) {
                    c.words.forEach(function (w) {
                        if (reg.test(w.text)) {
                            w.text = w.text.replace(reg, repl);
                            changed = true;
                        }
                    });
                    c.text = c.words.map(function (w) { return w.text; }).join(' ');
                }
            });

            if (changed) {
                window.g_captions_styled.pushHistory();
                runTranscriptFind();
                renderCaptionsPreview();
                renderTranscriptEditor();
            }
        });

        // Transcript Editor Text Size Controls
        $('#btn-transcript-text-size-increase').off('click').on('click', function () {
            var $range = $('#range-transcript-editor-text-size');
            var val = Math.min(200, parseInt($range.val() || '100', 10) + 10);
            $range.val(val).trigger('input');
        });

        $('#btn-transcript-text-size-decrease').off('click').on('click', function () {
            var $range = $('#range-transcript-editor-text-size');
            var val = Math.max(75, parseInt($range.val() || '100', 10) - 10);
            $range.val(val).trigger('input');
        });

        $('#value-transcript-editor-text-size').off('click').on('click', function () {
            $('#range-transcript-editor-text-size').val(100).trigger('input');
        });

        $('#range-transcript-editor-text-size').off('input').on('input', function () {
            var val = $(this).val();
            $('#value-transcript-editor-text-size').text(val + '%');
            var container = document.getElementById('captions-graphics-review-transcript-text');
            if (container) {
                container.style.fontSize = val + '%';
            }
        });

        // Timestamps Toggle
        $('#showTranscriptTimestamps').off('change').on('change', function () {
            var checked = $(this).is(':checked');
            $('.caption-timestamp-span').toggleClass('hidden', !checked);
        });

        // Apply Buttons
        $('#button-add-captions-graphics-go').on('click', function () {
            addStyledCaptionsToSequence();
        });

        $('#button-add-captions-tracks-go').on('click', function () {
            addCaptionsTrackToSequence();
        });

        // Export Dropdown
        $('#button-add-captions-graphics-go-export-options').on('click', function (e) {
            e.stopPropagation();
            $('#button-add-captions-graphics-go-popup-menu').toggleClass('hidden');
        });

        $(document).on('click', function () {
            $('#button-add-captions-graphics-go-popup-menu').addClass('hidden');
        });

        $('.button-export-srt-go').on('click', function () { exportSrt(); });
        $('.button-export-vtt-go').on('click', function () { exportVtt(); });
        $('.button-export-txt-go').on('click', function () { exportTxt(); });

        // Temp Files Cleaner Listeners
        $('#btn-clean-captions-temp, #btn-clean-captions-temp-top, #menu-btn-clean-captions-temp, .btn-clean-captions-temp-trigger').off('click').on('click', function (e) {
            e.stopPropagation();
            cleanCaptionsTempFiles();
        });

        $('#btn-open-captions-temp-folder').off('click').on('click', function (e) {
            e.stopPropagation();
            openCaptionsTempFolder();
        });

        $(document).on('click', '[data-tab="tabAddCaptions"]', function () {
            updateCaptionsTempSizeUI();
        });
    }

    // ── 13. Captions Temp Files Management & Cleanup ──
    function getTempLocations() {
        var locs = [];
        try {
            var os = require('os');
            var path = require('path');
            var fs = require('fs');

            if (os && typeof os.tmpdir === 'function') {
                var oTemp = path.resolve(os.tmpdir());
                if (locs.indexOf(oTemp) === -1) locs.push(oTemp);
            }
            if (process && process.env) {
                if (process.env.TEMP) {
                    var pTemp = path.resolve(process.env.TEMP);
                    if (locs.indexOf(pTemp) === -1) locs.push(pTemp);
                }
                if (process.env.TMP) {
                    var pTmp = path.resolve(process.env.TMP);
                    if (locs.indexOf(pTmp) === -1) locs.push(pTmp);
                }
                if (process.env.LOCALAPPDATA) {
                    var localTemp = path.resolve(path.join(process.env.LOCALAPPDATA, 'Temp'));
                    if (fs.existsSync(localTemp) && locs.indexOf(localTemp) === -1) locs.push(localTemp);
                }
            }
        } catch (e) {
            console.warn('[getTempLocations error]', e);
        }
        return locs;
    }

    function getFolderSizeRecursive(dirPath) {
        var size = 0;
        try {
            var fs = require('fs');
            var path = require('path');
            var files = fs.readdirSync(dirPath);
            for (var i = 0; i < files.length; i++) {
                var p = path.join(dirPath, files[i]);
                try {
                    var stat = fs.statSync(p);
                    if (stat.isDirectory()) {
                        size += getFolderSizeRecursive(p);
                    } else {
                        size += stat.size;
                    }
                } catch (stErr) {}
            }
        } catch (e) {}
        return size;
    }

    function deleteFolderRecursiveSafe(dirPath) {
        try {
            var fs = require('fs');
            var path = require('path');
            if (!fs.existsSync(dirPath)) return true;

            if (typeof fs.rmSync === 'function') {
                try {
                    fs.rmSync(dirPath, { recursive: true, force: true });
                    return true;
                } catch (rmErr) {}
            }

            var files = fs.readdirSync(dirPath);
            for (var i = 0; i < files.length; i++) {
                var curPath = path.join(dirPath, files[i]);
                try {
                    if (fs.lstatSync(curPath).isDirectory()) {
                        deleteFolderRecursiveSafe(curPath);
                    } else {
                        try { fs.chmodSync(curPath, 0o666); } catch (cm) {}
                        fs.unlinkSync(curPath);
                    }
                } catch (fErr) {}
            }
            try { fs.rmdirSync(dirPath); } catch (dErr) {}
            return true;
        } catch (err) {
            console.warn('[deleteFolderRecursiveSafe error]', dirPath, err);
            return false;
        }
    }

    function getCaptionsTempStats() {
        var totalSize = 0;
        var folderCount = 0;
        var fileCount = 0;
        var targets = [];

        try {
            var fs = require('fs');
            var path = require('path');
            var locs = getTempLocations();

            locs.forEach(function (dir) {
                if (!fs.existsSync(dir)) return;
                try {
                    var list = fs.readdirSync(dir);
                    list.forEach(function (name) {
                        if (/^anyheroespro_captions_/i.test(name) || /^anyheroespro_track_/i.test(name) || /^caption_\d{4}\.(png|mov)$/i.test(name)) {
                            var p = path.join(dir, name);
                            try {
                                var stat = fs.statSync(p);
                                if (stat.isDirectory()) {
                                    folderCount++;
                                    var sz = getFolderSizeRecursive(p);
                                    totalSize += sz;
                                    targets.push({ path: p, isDir: true, size: sz });
                                } else {
                                    fileCount++;
                                    totalSize += stat.size;
                                    targets.push({ path: p, isDir: false, size: stat.size });
                                }
                            } catch (itemErr) {}
                        }
                    });
                } catch (dirErr) {}
            });
        } catch (e) {
            console.warn('[getCaptionsTempStats error]', e);
        }

        var formatted = '0 KB';
        if (totalSize >= 1024 * 1024 * 1024) {
            formatted = (totalSize / (1024 * 1024 * 1024)).toFixed(2) + ' GB';
        } else if (totalSize >= 1024 * 1024) {
            formatted = (totalSize / (1024 * 1024)).toFixed(1) + ' MB';
        } else if (totalSize >= 1024) {
            formatted = Math.round(totalSize / 1024) + ' KB';
        }

        return {
            totalSize: totalSize,
            folderCount: folderCount,
            fileCount: fileCount,
            formatted: formatted,
            targets: targets
        };
    }

    function updateCaptionsTempSizeUI() {
        try {
            var stats = getCaptionsTempStats();
            var text = stats.formatted;
            $('#badge-captions-temp-size, .badge-captions-temp-size').text(text);
            if (stats.totalSize === 0) {
                $('#badge-captions-temp-size, .badge-captions-temp-size')
                    .removeClass('bg-red-800 bg-red-900')
                    .addClass('bg-green-700/80')
                    .text('0 KB (فارغ)');
            } else {
                $('#badge-captions-temp-size, .badge-captions-temp-size')
                    .removeClass('bg-green-700/80')
                    .addClass('bg-red-800');
            }
        } catch (e) {
            console.warn('[updateCaptionsTempSizeUI error]', e);
        }
    }

    function cleanCaptionsTempFiles() {
        var stats = getCaptionsTempStats();
        if (stats.totalSize === 0 || stats.targets.length === 0) {
            alert('✨ مجلد التمب نظيف بالفعل! لا توجد ملفات كابشن مؤقتة حالياً.');
            updateCaptionsTempSizeUI();
            return;
        }

        var confirmMsg = '🧹 هل أنت متأكد من رغبتك في حذف جميع ملفات ومجلدات الكابشن المؤقتة لتوفير مساحة القرص؟\n\n' +
            '• المساحة المتوفرة للحذف: ' + stats.formatted + '\n' +
            '• عدد المجلدات المستهدفة: ' + stats.folderCount + ' مجلد\n\n' +
            'سيتم حذف صور PNG وملفات الكابشن المؤقتة الناتجة من عمليات التصدير السابقة.';

        if (!confirm(confirmMsg)) {
            return;
        }

        var fs = require('fs');
        var deletedCount = 0;
        var freedBytes = 0;

        stats.targets.forEach(function (item) {
            try {
                if (item.isDir) {
                    if (deleteFolderRecursiveSafe(item.path)) {
                        deletedCount++;
                        freedBytes += item.size;
                    }
                } else {
                    if (fs.existsSync(item.path)) {
                        try { fs.chmodSync(item.path, 0o666); } catch (cm) {}
                        fs.unlinkSync(item.path);
                        deletedCount++;
                        freedBytes += item.size;
                    }
                }
            } catch (delErr) {
                console.warn('[cleanCaptionsTempFiles skip]', item.path, delErr);
            }
        });

        updateCaptionsTempSizeUI();

        var freedFormatted = '0 KB';
        if (freedBytes >= 1024 * 1024 * 1024) {
            freedFormatted = (freedBytes / (1024 * 1024 * 1024)).toFixed(2) + ' GB';
        } else if (freedBytes >= 1024 * 1024) {
            freedFormatted = (freedBytes / (1024 * 1024)).toFixed(1) + ' MB';
        } else if (freedBytes >= 1024) {
            freedFormatted = Math.round(freedBytes / 1024) + ' KB';
        }

        alert('🎉 تم تنظيف ملفات التمب بنجاح!\n\n• المساحة التي تم توفيرها: ' + freedFormatted + '\n• تم حذف ' + deletedCount + ' مجلد/ملف مؤقت بنجاح.');
    }

    function openCaptionsTempFolder() {
        try {
            var os = require('os');
            var path = require('path');
            var child_process = require('child_process');
            var tempDir = os.tmpdir();

            if (process.platform === 'win32') {
                child_process.exec('explorer.exe "' + tempDir.replace(/\//g, '\\') + '"');
            } else if (process.platform === 'darwin') {
                child_process.exec('open "' + tempDir + '"');
            } else {
                child_process.exec('xdg-open "' + tempDir + '"');
            }
        } catch (e) {
            console.warn('[openCaptionsTempFolder error]', e);
            alert('مسار مجلد التمب:\n' + require('os').tmpdir());
        }
    }

    // ── 14. Initialization on DOM Ready ──
    $(document).ready(function () {
        initPickrs();
        initCustomFontManager();
        renderPresetButtons();
        setupEventListeners();
        updateCaptionsTempSizeUI();

        // Populate Font Select2
        var $fontSelect = $('#select-captions-graphics-font-family');
        if ($fontSelect.length > 0) {
            var popularFonts = [
                'Montserrat', 'Cairo', 'SST Arabic', 'Tajawal', 'Almarai', 'El Messiri',
                'Alexandria', 'Inter', 'Arial', 'Boogaloo', 'Amiri', 'Changa', 'Reem Kufi'
            ];
            var fontOptions = '';
            popularFonts.forEach(function (f) {
                fontOptions += '<option value="' + f + '">' + f + '</option>';
            });
            $fontSelect.html(fontOptions);
        }

        // Restore the user's last Add Captions look (font, size, weight, spacing, shadow, animations, colours)
        try {
            if (restoreAddCaptionsSettings()) {
                console.log('[anyheroespro Add Captions] Restored saved user settings');
                // Self-heal v1.6.8/v1.6.9 moving-pill presets that accidentally persisted #checkbox-captions-graphics-box = true
                if (_activeCaptionPresetName && /^anyheroespro\s+(Smart Box|Royal Sapphire|Bronze Prestige|Ruby Cinema|Midnight Ice)/i.test(_activeCaptionPresetName)) {
                    var $boxCb = $('#checkbox-captions-graphics-box');
                    var $dispSel = $('#select-captions-display-mode');
                    if ($boxCb.is(':checked') && $dispSel.val() === 'karaoke-box') {
                        $boxCb.prop('checked', false);
                        syncAllCaptionAccordionPanels();
                        scheduleSaveAddCaptionsSettings();
                    }
                }
                try { renderCaptionsPreview(); } catch (_) {}
            }
        } catch (eRestore) { console.warn('[anyheroespro Add Captions] settings restore skipped:', eRestore); }

        console.log('🎉 [anyheroespro Add Captions Engine] Initialized and Ready with BiDi & Dual Custom Fonts!');
    });

})();
