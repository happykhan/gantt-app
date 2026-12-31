---
name: Gantt Builder
description: A transit map for editing schedules and a paper figure for review.
colors:
  ink: "#142638"
  paper: "#fff"
  muted: "#536577"
  line: "#dbe3e8"
  rule: "#acbdc9"
  rail: "#f3f6f8"
  accent: "#006760"
  wash: "#dbf3ed"
  amber: "#ffc745"
  danger: "#a73323"
typography:
  title:
    fontFamily: "Helvetica Neue, Arial, sans-serif"
    fontSize: "36px"
    fontWeight: 700
    lineHeight: 1.15
    letterSpacing: "-0.026em"
  body:
    fontFamily: "Helvetica Neue, Arial, sans-serif"
    fontSize: "15px"
    lineHeight: 1.45
  label:
    fontSize: "14px"
    fontWeight: 600
  figure-title:
    fontFamily: "Georgia, serif"
    fontSize: "31px"
rounded:
  control: "6px"
  dialog: "10px"
  bar: "8px"
spacing:
  gap: "8px"
  pair: "12px"
  field: "16px"
components:
  export:
    backgroundColor: "{colors.amber}"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
  primary:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper}"
    padding: "9px 19px"
  outline:
    textColor: "{colors.accent}"
    padding: "9px 18px"
  field:
    backgroundColor: "{colors.paper}"
    padding: "9px 12px"
  package:
    backgroundColor: "{colors.paper}"
    height: "44px"
  activity:
    backgroundColor: "{colors.wash}"
  view:
    textColor: "{colors.ink}"
---
# Design System: Gantt Builder

## Overview
**Creative North Star: "Transit map"**

Follow a package down and dates across.

## Colors
Use amber for export, mint for selection and brick for errors.

**The Paper Rule.** Export all tasks on white with a package key, regardless of filters or theme.

## Typography
Use tabular dates. On phones use 27px titles and 14px body.

## Layout
At 1120px scroll the index. At 760px stack fields. In plots under 620px show package codes.

## Elevation & Depth
Lift only the active filter.

## Shapes
Round bars except in print or with text inside.

## Components
- **Packages** show colour, name, count and pencil.
- **Actions** use a 2px focus outline and 52% opacity when disabled.

## Do's and Don'ts
### Do:
- **Do** connect adjacent stops only within one package.
- **Do** keep task names visible when scrolling dates in column mode.

### Don't:
- **Don't** print selection strokes or station tracks.
- **Don't** crop exports to the active filter.

## Editor and print reference

The 72px navy navigation leads to a full-width study header. A 174px package index and a 322px inspector flank the chart on wide screens. A narrow screen uses a scrolling package list and a dialog. Keep selection visible in the chart when opening a task. A package edit changes all its activities. Assigning a task to a different package affects just that row.

Use 4px route lines with hollow stops. Draw a diamond for a milestone. Keep the label column fixed while the calendar scrolls. Package colours encode membership, while a task may have its own bar colour. Include names with colours in the package selector and repeat codes on narrow plots.

The paper version has an optional 31px Georgia title and an activity column with package codes. Include the complete key below the calendar. Check the A4 text estimate before downloading. A larger raster scale improves resolution but leaves printed type size unchanged.
