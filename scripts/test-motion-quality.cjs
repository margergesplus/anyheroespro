const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

// Inspect the panel's base artwork rules without a browser or a CEP installation.
// Ignore responsive overrides; these checks cover the normal motion layer contract.
const css = fs.readFileSync(path.join(__dirname, '../plugin-src/css/hero.css'), 'utf8')
    .replace(/\/\*[\s\S]*?\*\//g, '').replace(/@media[^{]*\{(?:[^{}]|\{[^{}]*\})*\}/g, '');
function layer(name, playing) {
    const rules = {};
    const selectors = ['.ah-hero .' + name];
    if (playing) selectors.push('.ah-hero.ah-playing .' + name);
    for (const [, selector, body] of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
        if (!selector.split(',').some(s => selectors.includes(s.trim()))) continue;
        for (const property of body.split(';')) {
            const [key, value] = property.split(':');
            if (value) rules[key.trim()] = value.trim();
        }
    }
    return rules;
}

test('the portrait and movie swap atomically without a blank fade or a second character', () => {
    for (const playing of [false,true]) {
        const movie = layer('ah-performance', playing), portrait = layer('ah-figure', playing);
        assert.equal(Number(movie.opacity ?? 1), Number(playing));
        assert.equal(portrait.visibility !== 'hidden', !playing);
        for (const art of [portrait, movie]) {
            assert.doesNotMatch(art.transition || '', /\b(?:opacity|visibility|all)\b/, 'an interpolated swap leaves missing or doubled art');
        }
    }
});

test('CEP without CSS inset still anchors the video, image and SVG to one rectangle', () => {
    for (const name of ['ah-figure','ah-portrait','ah-performance']) {
        const style = layer(name, false);
        assert.equal(style.position,'absolute');assert.equal(style.top,'0',name);assert.equal(style.left,'0',name);
        assert.equal(style.width,'100%',name);assert.equal(style.height,'100%',name);
    }
});

test('alpha movies stay contained and unfiltered outside the tilted portrait', () => {
    const movie = layer('ah-performance', true);
    assert.equal(movie['object-fit'], 'contain');
    assert.equal(movie.width, '100%');assert.equal(movie.height, '100%');
    assert.equal(movie.filter || 'none', 'none');
    assert.equal(movie.transform || 'none', 'none');
    assert.equal(movie['pointer-events'], 'none');
});

test('all tab monitors including Super are visible idle, using a single in-card transport', () => {
    assert.doesNotMatch(css, /#tabSuperAnyheroespro\s*>\s*\.ah-hero:not\(\.ah-working\)[^{]*\{[^}]*display\s*:\s*none/);
    assert.equal(layer('ah-counter',false).color,'#dfbd96');
    assert.equal(layer('ah-transport',false).display,'flex');
    assert.equal(layer('ah-track',false).background,'#2b4165');
    assert.equal(layer('ah-orbit',false)['pointer-events'],'none');
});
