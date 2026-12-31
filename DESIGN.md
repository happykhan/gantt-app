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

<!-- impeccable:design-map -->
Name: Gantt Builder
Colors: primary: ink #142638; secondary: accent #006760; neutral: paper #fff; primary: amber #ffc745; secondary: wash #dbf3ed; secondary: danger #a73323; neutral: muted #536577; neutral: line #dbe3e8 (+2 more in the sidecar)
Fonts: Helvetica Neue (title, body); Georgia (figure-title)
Type sizes: title 36px, body 15px, label 14px, figure-title 31px
Spacing: gap 8px, pair 12px, field 16px
Radius: control 6px, dialog 10px, bar 8px
North Star: "Transit map"
Rules:
- The Paper Rule. Export all tasks on white with a package key, regardless of filters or theme.
Don't:
- Don't print selection strokes or station tracks.
- Don't crop exports to the active filter.
Do:
- Do connect adjacent stops only within one package.
- Do keep task names visible when scrolling dates in column mode.
Components (9): Packages, Actions, Export figure, Add task, Import, Task name, Work package, Selected activity, Timeline
Full: .impeccable/design-full.md (read a section when you need its detail)
