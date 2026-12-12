---
name: Smart Wordle Solver
description: A tactile graphite visual system for a five-letter word game.
colors:
  surface: "#20242c"
  surface-raised: "#282d37"
  surface-inset: "#1b1f26"
  ink: "#f4f6fa"
  muted: "#aeb8c8"
  edge: "#454f60"
  blue: "#3267e8"
  blue-hover: "#376ce5"
  focus: "#9dbaff"
  exact: "#19794f"
  present: "#efb343"
  absent: "#3b4351"
  feedback-ink: "#251c0c"
typography:
  display:
    fontFamily: '"Segoe UI", system-ui, sans-serif'
    fontSize: "clamp(44px, 5vw, 68px)"
    fontWeight: 800
    lineHeight: 1.04
    letterSpacing: "-.035em"
  body:
    fontFamily: '"Segoe UI", system-ui, sans-serif'
    fontSize: "16px"
    lineHeight: 1.5
  label:
    fontFamily: '"Segoe UI", system-ui, sans-serif'
    fontSize: "11px"
    fontWeight: 700
    letterSpacing: ".06em"
  key:
    fontFamily: '"Segoe UI", system-ui, sans-serif'
    fontSize: "13px"
    fontWeight: 750
  tile:
    fontFamily: '"Segoe UI", system-ui, sans-serif'
    fontSize: "28px"
    fontWeight: 750
    lineHeight: 1
rounded:
  small: "4px"
  key: "7px"
  tile: "9px"
  button: "10px"
  panel: "16px"
spacing:
  key-gap: "6px"
  board-gap: "8px"
  keyboard-gap: "9px"
  control-gap: "12px"
  panel-padding: "28px"
components:
  button-primary:
    backgroundColor: "{colors.blue}"
    textColor: "#fff"
    rounded: "{rounded.key}"
    width: "64px"
    height: "46px"
    padding: "0"
  button-primary-hover:
    backgroundColor: "{colors.blue-hover}"
  button-secondary:
    backgroundColor: "{colors.surface-raised}"
    textColor: "{colors.ink}"
    rounded: "{rounded.button}"
    padding: "11px 18px"
  keyboard-key:
    backgroundColor: "{colors.surface-raised}"
    textColor: "{colors.ink}"
    typography: "{typography.key}"
    rounded: "{rounded.key}"
    width: "40px"
    height: "46px"
    padding: "0"
  tile-inset:
    backgroundColor: "{colors.surface-inset}"
    textColor: "{colors.ink}"
    typography: "{typography.tile}"
    rounded: "{rounded.tile}"
  tile-exact:
    backgroundColor: "{colors.exact}"
    textColor: "{colors.ink}"
  tile-present:
    backgroundColor: "{colors.present}"
    textColor: "{colors.feedback-ink}"
  tile-absent:
    backgroundColor: "{colors.absent}"
    textColor: "{colors.ink}"
---

# Design System: Smart Wordle Solver

## Overview

**Creative North Star: "Molded Graphite"**

Molded Graphite gives Smart Wordle Solver a quiet, tactile working surface: dark graphite, bold pale type, one clear blue submission action, and restrained raised keys around inset letter wells. The user's chosen subtle neumorphism is structural; it makes controls and the board easy to distinguish.

The interface uses the local Segoe UI system stack for immediate rendering and familiar Windows text. Color and visible focus communicate state independently of shadow, while feedback arrives without delayed tile reveals.

**Key Characteristics:**

- Graphite surfaces with restrained paired shadows.
- Bold pale type and a strong blue Enter key.
- Inset letter wells with immediate semantic scoring.

## Colors

Cool graphite neutrals support a compact, high-contrast palette. Frontmatter values are normative; the names below describe their use.

### Primary

- **Cobalt Action** (`blue`, `blue-hover`): Enter submission and its hover response.
- **Pale Blue Focus** (`focus`): keyboard focus and the emphasized heading phrase.

### Secondary

- **Evergreen Exact** (`exact`): correct letters in the correct position.
- **Amber Elsewhere** (`present`): correct letters in another position, with dark `feedback-ink` for legibility.

### Neutral

- **Graphite** (`surface`): page and game panel.
- **Raised Graphite** (`surface-raised`): keys and New word.
- **Inset Graphite** (`surface-inset`): empty letter wells.
- **Pale Ink** (`ink`): primary text; **Cool Muted** (`muted`): instructions and status.
- **Slate Edge** (`edge`): compact key-hint borders and scrollbar.
- **Absent Slate** (`absent`): letters excluded from the word.

**The Feedback Rule.** Keep blue for actions and emphasis; use green, amber, and slate for exact, elsewhere, and absent feedback.

## Typography

Display and body share `"Segoe UI", system-ui, sans-serif`. This is the chosen local stack for the working game; no font download is required. The heading is heavy and tightly tracked, while small labels and controls remain crisp.

The frontmatter records the desktop display, body, game label, key, and tile roles. Instruction copy uses a relaxed line height (1.7) and a short measure (38ch). The brand uses strong type (19px, weight 800, .08em tracking); New word uses a quieter control label (14px, weight 650). Responsive type changes are recorded below.

## Layout

The current game uses a centered container (`min(1120px, calc(100% - 64px))`) with a masthead (96px minimum height). Desktop play has an instruction column and a game column capped at 536px, separated by `clamp(32px, 5vw, 80px)`. The game panel has 28px padding. Its six-by-five board is capped at 336px, with square tiles and 8px row/column gaps; the keyboard uses 9px row gaps and 6px key gaps.

At 850px and below, the container becomes `min(536px, calc(100% - 40px))`, the masthead minimum is 88px, and play stacks into one column with a 28px gap. The introduction centers; its heading is 44px with 1.08 line height, its copy is 14px with a 46ch measure, and the physical-keyboard hint hides.

At 440px and below, outer gutters become 16px, the heading becomes 38px, and instruction copy becomes 13px with 1.6 line height. New word has a 44px minimum height and 10px 12px padding. Panel padding becomes 20px 14px; the board caps at 300px with 7px gaps, 26px letters, and 7px tile corners. Keyboard gaps become 5px; keys flex to fit, retain a 44px minimum height, and wide keys receive 1.6 times the available width.

## Elevation & Depth

Subtle neumorphism is a confirmed material choice. Paired soft dark and light shadows raise controls; paired inset shadows carve empty wells and pressed controls. The panel has a broader soft lift. These are smooth diffuse shadows, never hard offset decoration.

The source's `shadow-raised` and `shadow-inset` custom properties are the shared vocabulary. Keyboard keys use a smaller paired shadow, and the game panel uses its own larger pair; exact values live in the sidecar. Scored tiles replace the inset well with solid semantic color and a fine inner highlight.

**The Visible State Rule.** Depth never replaces readable text, scored color, or the visible keyboard focus outline.

## Shapes

Soft rectangular forms are consistent across the system: compact marks and key hints use the small radius; keys, letter wells, secondary actions, and the enclosing game panel use their named frontmatter radii. Letter wells stay square through aspect ratio. The panel relies on its material depth rather than an added border.

## Components

### Enter

The primary action is the existing wide blue keyboard key. It uses an 11px heavy label, white text, the keyboard's raised shadow, a blue hover, and an inset press state. Its desktop width is 64px and minimum height is 46px; narrow-screen sizing follows Layout.

### New word

A quieter raised graphite button combines text with an inline refresh SVG. Hover lightens its surface; pressing returns it to the page surface with an inset shadow. It uses the shared visible focus outline.

### Keyboard key

A raised graphite key uses the key type role, a zero border, and a 100ms ease-out background/shadow transition. Hover lightens the key; pressing insets it. Exact, elsewhere, and absent states use the same semantic colors as the board; absent keys gain a small inset shadow. Enter and deletion are wider keys.

### Letter tile

Empty tiles are inset wells. Filled, unsubmitted tiles gain a lighter graphite fill and a visible inner stroke. Exact, elsewhere, and absent tiles are solid feedback colors; amber tiles use dark text. Tiles are display cells, not standalone editable fields or buttons.

### Game panel and feedback

The panel groups the board, attempt label, live status, and keyboard. Status reserves a minimum line (24px); strong status uses pale bold text. The component gallery represents the actual keys, actions, and tiles rather than inventing text fields or navigation.

All buttons share a pale-blue visible focus outline (3px, offset 5px); disabled buttons use .5 opacity, a default cursor, and no shadow. New word transitions take 140ms ease-out. Invalid submission shakes the row horizontally over 160ms; reduced-motion preference removes all animations and transitions.

## Do's and Don'ts

### Do:

- Do preserve raised controls and inset empty tiles as the tactile signature.
- Do retain the visible focus outline and reduced-motion behavior.
- Do keep letter feedback immediate and consistent between the board and keyboard.

### Don't:

- Don't replace the approved graphite palette with the former pastel treatment.
- Don't introduce hosted fonts for this local game.
- Don't add delayed row reveals or decorative motion to submission feedback.

