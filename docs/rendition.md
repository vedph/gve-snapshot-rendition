# GVE Snapshot Rendition Component

- [GVE Snapshot Rendition Component](#gve-snapshot-rendition-component)
  - [Rendered Entities](#rendered-entities)
  - [Animations](#animations)
  - [Base Text](#base-text)
  - [Added Elements Rendition](#added-elements-rendition)
    - [Element Transforms](#element-transforms)
    - [Relative Element Positioning](#relative-element-positioning)
      - [1. Initial Position](#1-initial-position)
      - [2. Offset](#2-offset)
    - [Added Elements Prolog](#added-elements-prolog)
  - [Additional Text](#additional-text)
  - [Text Rendition Features](#text-rendition-features)
  - [Init Features](#init-features)
  - [Hints](#hints)
    - [Hint SVG Content Property](#hint-svg-content-property)
      - [Hint Rendition Features](#hint-rendition-features)
      - [Hint SVG Placeholders](#hint-svg-placeholders)
    - [Hint Transformation Properties](#hint-transformation-properties)
    - [Hint Positioning Properties](#hint-positioning-properties)
    - [Hint Animation Property](#hint-animation-property)
    - [Hint SVG Rendition](#hint-svg-rendition)
      - [Displaced Hints](#displaced-hints)
    - [Designing Hints](#designing-hints)
    - [The Design Canvas and the Sentinel Rectangle](#the-design-canvas-and-the-sentinel-rectangle)
  - [Drawing Logic](#drawing-logic)
  - [Component Design](#component-design)
    - [API](#api)
    - [Component Settings](#component-settings)
    - [Component UI](#component-ui)
      - [Component UI: Toolbar Area](#component-ui-toolbar-area)
      - [Component UI: Text Rendition Area](#component-ui-text-rendition-area)
      - [Component UI: Versions List Area](#component-ui-versions-list-area)
        - [Text Hilites](#text-hilites)
      - [Component UI: Version Text Area](#component-ui-version-text-area)
      - [Component UI: Details Area](#component-ui-details-area)
  - [Example](#example)

This library contains custom web components and their logic.

The purpose of the main component is to render an interactive representation of the multiple versions of a text, as defined by editing operations (delete, insert, replace, etc.) and their features (=metadata, used for both visual and textual annotations which the operation injects into the output text).

Text variants are built by accumulating the changes made to it by each editing operation from an ordered set of them. Except for the first operation, which works on the base text, each operation gets as input the output of a previous operation, and outputs a new version of the text, progressively numbered (`v1`, `v2`... etc.).

Each operation has a set of features, which are name=value pairs where both name and value are strings. Among them, some are used by this component to define its rendering parameters for the visual counterpart of each operation (the so-called "hints").

The component is completely based on **SVG** on a **text rendition area**, which is complemented by other areas used for toolbars and other purposes.

The idea for this web component is to represent the changes to the text in a symbolic, yet fully diplomatic way. So we do not want to just output the text generated each time we execute an operation; we want to represent how it appears on the original sheet. Everything gets _accumulated_ on the same display surface, operation after operation; just like everything accumulates on the same sheet, editing after editing.

The display starts with the _base text_. Now, say a delete operation removes a word. Say this is represented in the original sheet by a line drawn on top of that word. This line hints at the deletion operation. So, while the delete operation effectively generates a text which no longer contains that word, graphically we still have that word, with a line on it.

Thus, the component will display right this: a line on top of the word. The generated text is displayed in the text version area, but in the main text rendition area, we just add that: a line.

Now, say the next operation replaces a word X with another one Y, and that in the sheet, this happens to be graphically represented by word Y written in smaller size, right above word X. Again, the operation generates a new text with the replaced word, but the main text rendition area just shows word Y above word X. And so forth. These "hints" about operations get accumulated, thus reproducing the original sheet and its signs; while the new text appears in another area of the same component.

## Rendered Entities

The component renders with SVG these entities:

- **base text**: the `v0` text, the input text to start with to transform it via editing operations. In most cases, in real world it is visually identified by the text written on regular rows, with the same ink, by the same hand.
- **additional text**: the text successively _added_ by insert/replace operations. This is drawn character by character, just like the base text, but its size, position, and rendering features are calculated according to the operation's features and the default rendering settings.
- **hints** which represent the visual counterparts of each editing operation. Each operation has 0-N hints, defined in the order they are meant to be displayed. Each hint can be any shape, e.g. a stroke on a word corresponding to a delete operation for that word, or also some static text like an annotation. Hints too are defined via SVG.

So there is a fundamental difference between the SVG elements added to represent the base text and all the others added later, i.e. additional text and hints:

- the _base text_ elements are added all at once at the very start, following a predictable layout (even with some optional overrides defined by [init features](#init-features)).
- the _added_ elements are added later, when moving from one version to the next one; their position and size are computed according to their rendition properties and features, and refer to some specific portion of the base text.

All elements added stay there forever, thus accumulating when moving from one version to the next one. This implies that if moving backwards they are removed.

We call both _additional text_ and _hints_ as **added elements**, in contrast with **base elements** which exist since the beginning and are added only at once and never removed.

> A special class of temporarily added elements are [text hilites](#text-hilites). These are just a visualization artifact triggered by user action; they totally depend on existing SVG elements for their size and position, and they do not interact in any other way with them. So, when describing the component's rendition we can ignore them.

## Animations

A crucial feature of the component is that it must show text changes dynamically, in action, smoothly transforming each version into the next one. This requires a systematic usage of animations to show the continuity of the text making process from stage to stage.

All animations are based on the **GSAP library**. We use GSAP for animations because it's robust and powerful, and has many powerful plugins available. Note that while plugins first were limited to paid subscriptions, they are now _freely available_ for everyone. All what is required to use a plugin is registering it once in code, e.g.:

```ts
// register a plugin for use
gsap.registerPlugin(DrawSVGPlugin);
console.log("DrawSVG plugin registered:", gsap.plugins.drawSVG !== undefined);
```

💡 For GSAP you can see:

- [GSAP Documentation](https://greensock.com/docs/)
- [DrawSVG Plugin](https://greensock.com/docs/v3/Plugins/DrawSVGPlugin): plugin for animating SVG.

As all the elements which enter the text rendition never leave it, all settings-based animations represent _entrance_ animations, and they are provided via JS code fragments in **settings**.

> Besides settings-based animations, other animations exist, managed by code only, like transitions in [spreading](#drawing-logic) or [text hilites](#text-hilites), which are rectangle SVG elements temporarily displayed behind text elements to "hilite" them.

There are 2 places for animation code fragments in settings:

- `animations`: the main "catalog" of animations is a dictionary where key=animation ID (an arbitrary string) and value=JS code fragment representing the animation.
- `hints`: each hint can have its own animation JS code fragment in its `animation` property. When this property value starts with `#`, it does not directly contain the code fragment, but it is rather a reference to an animation expected to be present in `animations`. So, for instance `#wipe-right` is the reference to an animation expected to be found in `animations` under key `wipe-right`.

All animations **target** a single designated element; for text characters, this is an SVG `text` element; for hints, this is a root `g` element in the hint SVG code fragment. As this is a custom web component, it uses Shadow DOM, which makes such code fragments for animation unable to use `getElementById` to get a reference to the target element. We thus need to _explicitly provide a reference to this element_ to the GSAP code. So, the rendering component:

1. creates the _target element_, with its computed size and position and (when it is going to animate its entrance) sets its initial opacity to 0.
2. creates a _JS function_ wrapping the JS animation code fragment got from settings; the function receives these parameters:
   1. `gsap`: the global instance of the GSAP library, defined once outside this JS code;
   2. `targetEl`: the created target SVG element;
   3. `rootEl`: the root `svg` element of the whole text rendition area, should it ever be required by the GSAP animation code.

## Base Text

The base text is rendered in a predictable and simple way, according to the component's **rendition settings** (font family, size, color, etc.), which are set in this order of increasing specificity:

1. the _default settings_ of the component (set when the component is initialized).
2. the settings overridden by consumer code via _data binding_. So, the component uses all its default settings, unless overridden by the consumer code via binding.
3. the settings overridden by data via [init-features](#init-features), i.e. those features which are added by an initial annotation operation.

> The source for the base text is in `CharChainResult`.`text` as either an array of `CharNode`'s, or a string. When it is a string, the array of nodes is automatically generated by just creating one node per character, in their order, and assigning to each node a progressive ordinal number as its ID. So the first character of a text will get ID=1, the second ID=2, and so forth.

Base text **drawing logic**:

- the text is drawn by rendering **one character after another**, along the same baseline, until a LF character is found. Each character corresponds to a text node in the operation's output, and is thus a single `text` SVG element.
- each `text` SVG elements gets these computed **attributes**:
  - `id`=`n_` + the character node ID (which is a unique integer), e.g. `n_1` for the character node with ID=1.
  - `class`: the following space-delimited classes:
    - `node`, meaning this `text` element represents a character node (other `text` elements might be added from hints).
    - `v0`, meaning that this `text` element was added with the base text, rather than later by another operation.
- when a **LF character** is found (U+000A), a new line starts below the previous one, left-aligned with it. The baseline of specific lines can anyway be offset by [text rendition features](#text-rendition-features). The only other non-printable character used in text of any sort (both base text and additional text) is **space** (U+0020): as SVG has no intrinsic rendition for a `text` element including only one space, this must be rendered by offsetting the position of the next character by a specific amount. The amount must be calculated according to the width of a _reference character_, as rendered with the current text settings (font family, size, style, etc.). So, to this end, the component must:
  - use `m` as the reference character. Make this a constant, so I can change the reference character.
  - make the space width a fraction of the computed width of the reference character, once all the current text rendition settings have been applied to it. This is defined by component setting `spaceWidthFraction` which defaults to 0.33 as usually the space is 1/3 of the `m` width.
- text **never wraps**, whatever the container size. Anyway, the container supports zooming and panning for the whole text rendition area.

🎥 The base text **animation** is enabled when setting `charAnimationId` (whose value references an entry expected to be found in the `animations` catalog of animation code fragments in settings); otherwise, no animation is applied and the text appears at once. For each character rendered as an SVG `text` element:

1. the text element is created and added to the text rendition area with initial opacity=0.
2. the GSAP animation is wrapped in a function, which is invoked to run the animation.
3. after the animation completes, we continue with the next character.

## Added Elements Rendition

Before discussing [additional text](#additional-text) and [hints](#hints) in more detail, let us introduce their rendering logic, which for the most part is shared among them. Their SVG elements are always rendered with reference to text elements.

### Element Transforms

The elements rendered after the base text elements (=[additional text](#additional-text) and [hints](#hints)) can be prepared via transformations (scale and rotation) before being added.

⚠️ It should be stressed that this is NOT part of the rendition proper: this is just a preparation of those elements, before computing their [relative positioning](#relative-element-positioning). The drawing logic follows this sequence to be predictable and easy for hints designers; it is like drawing in a diagramming app:

1. first, you pick the shape to draw. In our logic, this means getting the corresponding character to render, or picking the hint to render from settings.
2. then, you freely resize and rotate it as you want. This is just for preparing the shape so it looks like you want it.
3. finally, you move that shape in the desired position.

So, scaling and rotation (the transforms) are not part of the positioning transform: they are applied first to prepare the hint; then, we simply translate it to position the handle at the target. The transforms, when present, are just preprocessing, which is _totally opaque_ to the component's renderer. The renderer just receives an element to position and add, whether the element had some transformations applied to it to prepare it, or not.

The transforms are **defined** as follows:

- for [additional text](#additional-text), this is set by the `r_rotate` [text rendition feature](#text-rendition-features). There is no scale for text, because its size is set by the `r_font-size` rendition feature.
- for [hints](#hints), this is set by hint's properties `scaleX`, `scaleY`, `rotation`, which can be overridden by the `r_h-scale-x`, `r_h-scale-y`, `r_h-rotation` [hint rendition features](#hint-rendition-features).

In both cases, the logic is the same.

### Relative Element Positioning

All SVG elements added after the base text elements (=[additional text](#additional-text) and [hints](#hints)) are positioned relative to one or more existing text elements, which work as their reference.

Positioning for these elements happens in two stages:

1. **initial position**: the designated position is computed.
2. **offsets**: if present, horizontal and/or vertical offsets (positive or negative) shift the computed position.

#### 1. Initial Position

This initial position defined as follows:

- for [additional text](#additional-text), this is set by the `r_t-position` [text rendition feature](#text-rendition-features).
- for [hints](#hints), this is set by hint's property `position`, which can be overridden by the `r_h-position` [hint rendition feature](#hint-rendition-features).

In both cases, the logic is the same.

The value of this **position** is an enumerated string telling where to place the element with reference to the _bounding rectangle of the reference text_ (which we name **RBR**; the bounding rectangle of the element positioned with reference to the RBR is named "EBR").

In more detail, the RBR is defined as _the rectangle including all the bounding rectangles of all the subsequent nodes displayed for the text "selected" by an operation_. These nodes are the input nodes defined by trace features as explained above. So if a segment to be deleted is "def", its bounding rectangle is the rectangle including all the rectangles for "d", "e", "f".

⚠️ Note that if the segment happens to be _split_ between lines, because it includes a LF, then there will be **multiple RBR's**, one for each portion of the segment text. In this case:

- the **additional text** just refers to the first RBR.
- the **hint** is _repeated_ for each RBR, except the hint having a placeholder element. So, more formally, for hints:

- for each reference bounding rectangle:
  - for each hint:
    - unless the hint is a placeholder hint and has already been drawn once, draw it and animate it.

The logic of this repetition for hints (and not for additional text or for placeholder hints) is that in most cases hints represent decorations on top of their reference text, e.g. a strikethrough on top of the text being deleted; so, if this text happens to be split between two lines, we still need to apply strikethrough to all the reference text, and not only to a portion of it. The exception for the placeholder element is due to the fact that the placeholder element is an element including dynamically defined text (e.g. the text being added by a replace/insert operation), and this text should not be repeated.

The enumerated values for the position relative to the RBR are named after the cardinal points of a compass position, and refer to a position of the EBR "outside" or "inside" the RBR:

- **outside**:
  - `n`: EBR-bottom edge aligned with RBR-top edge; horizontally centered.
  - `s`: EBR-top edge aligned with RBR-bottom edge; horizontally centered.
  - `w`: EBR-right edge aligned with RBR-left edge; vertically centered.
  - `e`: EBR-left edge aligned with RBR-right edge; vertically centered.
  - `nw`: EBR-bottom-right corner aligned with RBR-top-left corner.
  - `ne`: EBR-bottom-left corner aligned with RBR-top-right corner.
  - `sw`: EBR-top-right corner aligned with RBR-bottom-left corner.
  - `se`: EBR-top-left corner aligned with RBR-bottom-right corner.

This ASCII-picture diagram shows a smaller EBR positioned with reference to a bigger RBR (the different sizes are just used to make the diagrams smaller and have no implication on the elements sizes):

```txt
+---+       +---+       +---+
|nw |       | n |       |ne |
+---+-------+---+-------+---+
    |                   |
+---+                   +---+
| w |                   | e |
+---+                   +---+
    |                   |
+---+-------+---+-------+---+
|sw |       | s |       |se |
+---+       +---+       +---+
```

- **inside**:
  - `inw`=northwest corner: EBR-top-left corner aligned with RBR top-left-corner.
  - `ine`=northeast corner: EBR-top-right corner aligned with RBR top-right-corner.
  - `isw`=southwest corner: EBR-bottom-left corner aligned with RBR bottom-left-corner.
  - `ise`=southeast corner: EBR-bottom-right corner aligned with RBR bottom-right-corner.
  - `o` for origin: the EBR origin (=center) aligned with the RBR origin (=center). This is the _default_ when position is not explicitly specified.

The corresponding ASCII-picture diagram is:

```txt
+---+-----------+---+
|inw|           |ine|
+---+   +---+   +---+
|       | o |       |
+---+   +---+   +---+
|isw|           |ise|
+---+-----------+---+
```

⚠️ IMPORTANT! Note that hints have a crucial difference with reference to the above description: when they include a **handle** element, their position is not defined by their bounding rectangle, but rather by the bounding rectangle of this handle element. Other than that, in the end it always is a bounding rectangle to use for positioning with reference to the RBR, whether it is computed like for other elements, or overridden by the handle.

#### 2. Offset

Once the initial position has been computed, it can be offset by a specified amount:

- for [additional text](#additional-text), the offset is set by `r_t-offset-x` and `r_t-offset-y` [text rendition features](#text-rendition-features).
- for [hints](#hints), this is set by hint's properties `offsetX` and `offsetY`, which can be overridden by `r_h-offset-x` and `r_h-offset-y` [hint rendition features](#hint-rendition-features).

In both cases, the logic is the same.

Offsets use either a simple number, e.g. `10`, or a suffixed number, using these suffixes for metrics derived from the reference text bounds:

- `th` = reference text bounds height.
- `tw` = reference text bounds width.

> This way we can offset proportionally to the reference text. So, `10`=offset by 10, but `0.5th` = offset by half of the reference text height.

There are two offsets for X and Y:

- X offset: offsets the computed initial position by a specified amount. Default=0.
- Y offset: offsets the computed initial position by a specified amount. Default=0.

### Added Elements Prolog

Immediately before rendering added elements, a special animation can be triggered to adjust the existing elements panning. We call this animation **prolog**. This happens when the element which is going to be added, once its size and position have been fully computed, would fall _outside the currently visible portion of the text rendition area_.

In this case, _before adding the element_, an animation should _gracefully pan_ the existing elements so that there is just enough room to display the element which is going to be added. This prevents this element to be invisible or only partially visible to users.

Animating the panning adjustment here meets user's expectations, which are against any sudden change. The role of animations in this component is semantic, as they show the progressive making of the text, version after version, in a continuous flow, which would be visually broken by abrupt changes or leaps. This is why not only we need to pan the elements to make the new element visible, but we also need to animate this pan movement.

The duration of this transition animation is defined in the `prologDuration` setting.

## Additional Text

In addition, new text often comes from insert or replace operations. This text has the same model of the base text: each segment of text added is a sequence of character nodes, each with its unique ID and its set of features. Anyway, differently from the base text, their style, size and position are completely defined by specific rendition logic combined with its [text rendition features](#text-rendition-features).

Thus, the display procedure for text is:

1. first draw all the base text.
2. then, whenever an operation adding some text (i.e. insert or replace operations) must be rendered, draw its nodes on top of the existing text rendition area. Text accumulates, like when you write on a physical sheet of paper; once you have written the base text, you write other text wherever you find some room for it: maybe above the line, or below it, or next to it at its left or right, or at a corner with some callout pointing to the intended location, etc. In the end, the text drawn will be a faithful representation of what is seen on that sheet. Note that this also implies that deleted text does not disappear. It just stays there, maybe decorated by some hints like a strikethrough. Once the text is displayed, it stays there forever, even if the whole text might accommodate to fit newly added text, e.g. by making more room between two lines when a new text must be displayed above one of them and below the another one.

Like for base text, each SVG `text` element representing one character of the additional text gets these computed attributes:

- `id`=`n_` + the character node ID (which is a unique integer), e.g. `n_1` for the character node with ID=1.
- `class`: the following space-delimited classes:
  - `node`, meaning this `text` element represents a character node (other `text` elements might be added from hints).
  - `vN`, where `N`=number of the version output by the operation which added the `text` element. For instance, if the operation being processed tags its output version as `v3`, then the `text` elements for all the characters added by this operation will get a `v3` class.

> So in the end the `vN` class attribute in any SVG `text` element specifies which operation first introduced it in the text rendition area (the version output number is univocally linked to a specific operation). It is `v0` for the base text, and any positive number for text elements added by operations. This is also used to identify all the portions of text introduced by a specific version.

## Text Rendition Features

Text rendition features are used to override the default rendering settings for text (and sometimes also for hints), whether it is _base text_ (when used as [init-features](#init-features)), or the text progressively added by an insert/replace operation (_additional text_).

All rendering features have their name starting with `r_`. These are the only features taken into account by the renderer component for rendition purposes. Their list follows.

> As a general rule, all features starting with a prefix ending with underscore (like `r_` above) are conventionally considered to be functional features which are not usually displayed to end users.

- `r_char-offsets` (this is applicable only as an [init-feature](#init-features)!): the character offsets for rendering some specific text nodes (and thus indirectly also all the character nodes following it, up to line end). In most cases, this is used to change line layout by adding indent, or increasing or decreasing space between lines. Usually, text is rendered in a regular, predictable way, just like text is normally rendered in frame: one character after another on the same baseline, until a newline character is found. When this happens, a new line starts below the previous one, left-aligned with it. This is the default layout which assigns the position to each baseline, according to general settings defined in the component's settings (default font size, default spacing between lines, etc.). This default position can be changed for specific characters by the value of this feature, whose format repeats the pattern `ID:y=...,x=...` (where we can specify only `x`, only `y`, or both, in any order; values represent `px` units). In this pattern:
  - `ID`=character ID. Each character has its unique numeric ID directly got from snapshot data. So here we target the character to be offset. As per the general text layout rules, once we offset this target characters, all the other characters will follow on the same baseline, unless any of them has another offset.
  - `y`=Y offset to add to the computed character baseline, thus shifting its default position down (when the offset is positive) or up (when the offset is negative).
  - `x`=X offset to add to the computed character baseline, thus shifting its default position to the right (when the offset is positive) or to the left (when the offset is negative).
  - both `x` and `y` can be followed by a unit specifier. When not specified, the default unit is just pixels; otherwise, the value is followed by suffixes `tw`=text character average width (computed according to the current font and size) or `th`=text character average height.
- `r_char-offset`: this works as `r_char-offsets`, but it is provided in the features of a single character node, instead of being an initial setup for multiple characters. For instance, `3:y=10,x=20` means that before rendering the character with ID=3, the baseline will be shifted down by 10 and the X position of the next character will be offset by 20, thus effectively leaving a wider gap between the previous character and the next ones. All the following characters up will follow on this newly defined baseline, unless any of them happens to have another offset.

> The logic for these two features, `r_char-offsets` and `r_char-offset`, is equal; the only difference is that the former works on multiple characters at once. This is preferable to having just `r_char-offset` and using it multiple times, because when a character gets an offset, this affects not only it, but also all the following characters. So, order of application matters, and this could not be ensured when using multiple features, unless introducing ad-hoc logic which would be against generalization.

- `r_font-family`: the font family.
- `r_font-size`: the font size.
- `r_fore-color`: the foreground color.
- `r_back-color`: the background color.
- `r_italic`: the italic value (boolean).
- `r_bold`: the bold value (boolean).
- `r_underline`: the underline value (0-N being the thickness in `px`).
- `r_overline`: the overline value (as for underline).
- `r_strike`: the strikethrough value (as for underline).
- `r_text-line-style`: the style of overline, underline, or strikethrough: `solid`, `dotted`, `dashed`, `wavy` (as in SVG and CSS; corresponds to SVG `text-decoration-line`).
- `r_text-line-color`: the default color of the overline, underline or strikethrough.
- `r_rotate`: the rotation amount to be applied to each single character.
- `r_hints`: this feature is used to link the operation to any number of hints. The value is a space-delimited list of hint IDs, in the order they should be rendered for that operation.
- `r_hint-vars`: this has no effect on text; it is just a rendition feature used only to define a set of variables to be used by [hints placeholders](#hint-svg-placeholders). Each variable has name=value, and is separated with space. For instance, `color=red bold=1` to pass variables `color`=`red` and `bold`=`1` to the hints being rendered for the operation being processed.

The following text rendition features are applicable ONLY to **added text** (=text nodes added by insert/replace operations):

- `r_t-position`: the position of added text relative to the RBR.
- `r_t-offset-x`: the X offset for the added text, relative to the computed `r_t-position`.
- `r_t-offset-y`: the Y offset for the added text, relative to the computed `r_t-position`.
- `r_t-solid`: a boolean value (`1` or `0`), telling whether the added text behaves as "solid" (thus triggering [spreading](#drawing-logic)) or not (which is the default).
- `r_t-displaced-span`: a span of base text with format `IDxN` where `ID`=node ID and `N`=count of chars to include, to be used as the RBR instead of the default RBR. This works exactly like a [displaced hint](#displaced-hints), but is applied to added text.
- `r_t-value`: a display-only override for the text value of the operation (which is an operation introducing new text, and thus having this text in its `value` property -- i.e. an add or replace operation). This overrides the operation's `value` property which contains the added text so that something different can be displayed. For instance, say that an operation replaces `;` with `:`, but visually it is represented on a sheet of paper with a diagonal stroke on the comma, and a dot added above the line. This visually depicts two dots one above another, that is a colon; but really the text changes from `;` to `:`. So we can represent this with a replacement operation targeting `;`, with value `:` (the value which replaces the old text), but then visualize it as a diagonal stroke hint and an `r_t-value` equal to `.`. This way, instead of displaying `:` (the proper value of the replacement operation), we override it with `.` in the display only, thus mimicking what is on the sheet.

> All these features can be combined, so characters are displayed only after evaluating all of them, and their size and text layout changes accordingly to fit all the characters with their size, which may depend on one or more of these features. Also, in backend all rendition features have their lifespan limited to the version generated by their operation. This avoids accumulating them in the output context, ensuring that they are valid only for the immediate output of the operation containing them.

## Init Features

Init-features, when set, are provided by an **initial annotation operation**. Annotation operations are those operations which just modify the set of features, in most cases by adding new ones, without changing the text. So, the purpose of an initial annotation operation is to provide a sort of initial rendering setup. For instance, often init features are used to set line indents, by just adding x-offsets to the first characters of each indented line.

Init features are just _rendition features_ which happen to be used in the very first operation applied to the base text, which must be an annotation operation. So, when the result from a snapshot starts with an annotate operation and this operation contains rendition features, it is implied that these are going to override the component's settings themselves, thus defining new defaults.

So, all init features:

- apply to the rendition of the text (base or added).
- define the default for all text renditions, which can always be overridden by specific (non-init) features.

In other terms, this is a way of changing the corresponding settings of the renderer component. This way, we can inject settings from data, thus overriding those set by consumer software.

## Hints

Each hint represents the visual counterpart of an operation; it "hints" at it by means of its visuals, whence its name.

As for its implementation, the hint essentially is an SVG fragment representing something to be rendered on the component text rendition area and corresponding to a specific operation. This rendering always happens before adding the text possibly introduced by that operation, when there is any.

As for hints **usage**:

- hints are **defined** in a dictionary in the component's settings. The dictionary has a string key equal to the hint's ID, and a string value equal to its SVG code.
- hints are **linked** to operations via a special `r_hints` [text rendition feature](#text-rendition-features), which contains the IDs of all the hints to use for that operation. For instance, `r_hints` = `alpha beta` means that we want to apply 2 hints with ID `alpha` and `beta`, in this order.

The hint has these **properties**:

- `svg`: SVG code for hint's visuals, always having a root `g` element.
- `position`: relative position for the hint.
- `offsetX`: absolute (10) or proportional (`0.5th` = half text character average height, `0.5tw` = half text character average width).
- `offsetY`: absolute (10) or proportional (`0.5th` = half text character average height, `0.5tw` = half text character average width).
- `scaleX`: horizontal scale: `1` = match bounds width, `1.1` = 110% of bounds width.
- `scaleY`: vertical scale: `1` = match bounds height, `1.1` = 110% of bounds height.
- `rotation`: optional hint's rotation (`0`=none).
- `animation`: JS code for animating the hint's entrance via GSAP.
- `displacedRefSpan`: a span of base text with format `IDxN` where `ID`=node ID and `N`=count of chars to include, to be used as the RBR instead of the default RBR.

The following sections provide more details about some of these properties and their usage.

### Hint SVG Content Property

The hint's `svg` property (`OperationHint.svg`) is a string representing the SVG content of a hint. The SVG content has these characteristics:

- by convention, its **root element** is always a `g` element. This allows to manipulate the whole hint as a single entity (e.g. for transforming or animating it). So, there is no `svg` root; this is just a code fragment. When inserting it in the page, the component wraps the root `g` into a newly created `svg` element. When adding the hint, the component also adds a **unique identifier** to it, by setting the root `g` element's `id` attribute to a value like `hint-X` where `X` is built of:
  - the _operation's ID_. Each hint is linked to the operation which is going to generate the next step.
  - an _ordinal number_ suffix preceded by `-`: 1=first hint for that operation, 2=second hint for that operation, etc. This ensures that every hint `g` element placed in the component step being drawn is unique within that scope, because each operation has a unique GUID, and each operation's hint has its ordinal suffix.
- inside this root `g` element we can have **any SVG code** with groups, shapes, lines, text, etc. Apart from sizing and positioning it, and possibly overriding some of its properties dynamically (e.g. color, text decorations, etc.), the component will just render it as it is.
- it may contain a **handle** element with `id`=`handle`. This represents the "handle" for the SVG code, i.e. the point in it which is used as _the reference for positioning it_. If there is no such handle element, then the component just uses the _bounding rectangle_ for the whole SVG (i.e. its root `g` element, which is always present). Often, in the hint SVG code the handle element has opacity=0 so it is not visible; but this is up to the SVG code you get from the hint. Anyway, the setting `showHintHandles` can force such hidden handles to be displayed setting their opacity to 1 for diagnostic purposes. So, in the end the handle element is just a way of overriding the bounding rectangle used for positioning the hint; when not specified, we just position it as for any other [added element](#added-elements-rendition), using the bounding rectangle of its whole content.
- it may contain a **placeholder** element with `id`=`placeholder`. This is usually an SVG shape, like a rectangle including a `text` SVG element which represents the text to draw, or directly a `text` element. Whatever the placeholder element is, in the end it either is a `text` element, or it contains a `text` element. This text element has this behavior:
  - its _text value_ is resolved at runtime: in the hint SVG, it is just the _name of the variable_ containing the text. This is equal to the name of a _feature_ which is supposed to be provided by the same operation the hints belongs to. If a feature with this name is not found, the text value will just be the feature name, so that users will be able to understand that there are issues in their data.
  - as for its _size_:
    - when the hint's placeholder element has a `class` attribute equal to `fit`, the text's size is calculated so that its content fits the container element with the `placeholder` ID. For instance, the SVG code of the hint might represent a callout for insertion, where the balloon is a rectangle with id=`placeholder`, and the line ends into the handle point. This way, the text being added will appear inside the balloon. So, here the text must fit into the container.
    - else, the text value and the settings for drawing it determine the resulting size of `text`. This implies that all the SVG elements containing this `text` element, including the root `g` element, must scale to fit it inside them. So, this is the inverse case with reference to the default one: here the container must fit the text.

> In the documentation, we refer to hints whose SVG include a placeholder element as _placeholder hints_. There can be only either 0 or 1 placeholder hints per operation.

#### Hint Rendition Features

Hints have their design-time properties set for position, offset, scale, rotation and other behavior. Yet, most of these properties can be overridden by specific features, the hint rendition features (similarly to what happens with [text rendition features](#text-rendition-features)). By definition, they are applicable ONLY to **hints**, and are used to override their corresponding property in the hint's design.

By default, the hint rendition features apply to ALL the hints in the operation (those listed by `r_hints`), unless the property value starts with `@` followed by a space delimited list of hint IDs, ended by `:`; in this case, it applies ONLY to those hints matching the list. For instance, `r_h-position`=`e` applies to ALL hints overriding their `position` property to `e`; while `@alpha beta:e` applies ONLY to hints with IDs `alpha` and `beta`, overriding their `position` property to `e`. These hint property override features are:

- `r_h-position`: override hint's `position` property: see [hints](#hints).
- `r_h-offset-x`: override hint's `offsetX` property.
- `r_h-offset-y`: override hint's `offsetY` property.
- `r_h-scale-x`: override hint's `scaleX` property.
- `r_h-scale-y`: override hint's `scaleY` property.
- `r_h-rotation`: override hint's `rotation` property.
- `r_h-solid`: override hint's `solid` property.
- `r_h-displaced-span`: override hint's `desplacedRefSpan` property (for [displaced hints](#displaced-hints)).

#### Hint SVG Placeholders

The SVG code in the hint's `svg` property can include placeholders, which are wrapped in `{{...}}` (whiskers) and are represented by the name of the feature we want to get the value from. For instance, `<rect width="100" height="50" fill="{{r_color}}" />` has a placeholder `{{r_color}}` meaning that we will have to replace it with the value of a feature named `r_color` (or with nothing, when that feature is not found).

A placeholder can also specify any number of **fallback names**, separated by `??`. Names are tried from left to right, and the first one having a value wins; when none resolves, the placeholder is left as it is. For instance, `{{r_fore-color ?? r_color}}` resolves to the value of the `r_fore-color` feature when defined, and otherwise to the value of the `r_color` feature. There is no limit to the number of appended fallback names (e.g. `{{a ?? b ?? c}}`).

When getting the hint's `svg`, the component must take care of resolving all these placeholders before proceeding further.

### Hint Transformation Properties

These properties are used to transform the hint _before_ filling placeholder elements, and before positioning the hint. These transformation affect the hint's size, so it is essential that they are applied before calculating its position. For placeholder elements, further size adjustments can be made according to the rendering mode chosen for that placeholder (`fit` or not); so, these will happen after these transformations, but before positioning the hint. This way:

- in `fit` mode, the transformations described by these properties will affect dynamically rendered text, as text fits into its placeholder container.
- in the default (non-`fit`) mode, the transformations described by these properties will not affect dynamically rendered text, which has its own preset size depending on its text rendition settings.

The hint transformation properties are:

- `scale`: the scale for drawing the hint. The initial size of the hint is equal to the size of its reference bounding rectangle, but the `scale` property can scale it up or down. The default is 1=no scaling, else it will be 1.1=110%, 0.9=90%, etc. Scaling is made with reference to the origin of the reference bounding rectangle.
- `rotation`: the rotation for drawing the hint, done with reference to the origin of the reference bounding rectangle. Default=0 (no rotation).

### Hint Positioning Properties

These properties define the position of the hint. As hint positioning is relative, _defining the position involves first defining the size_ of the hint's bounding rectangle.

The hint size is calculated in such a way that it can be easily predicted, because this is essential to let users create and provide their own hint SVG code.

In general, the idea is:

(1) start with a hint which has exactly _the same size and position_ of the bounding rectangle (the RBR) containing the SVG `text` elements corresponding to the affected nodes. For instance, say you have a diagonal stroke hint representing the deletion of 3 characters ABC; we want this diagonal line to be drawn on top of these 3 characters: no more, no less. Thus, independently from the original (design) size of the hint's SVG, we must scale it so that it _fits_ this RBR. It is like having a patch we want to stick on top of a rectangle: first we enlarge/shrink it so that it perfectly fits in it, then we stick it on top of that rectangle (the RBR).

This is complicated by two more aspects:

- the position is always _relative to the RBR_. In its default value, `o`, it is equal to it and relative to its center (`o`=origin). We use the center because it will preserve the relative position when scaling the hint; otherwise, it would be displaced once scaled. Other relative positions can be specified: `n`=north, `ne`=north-east, etc.; but they are always relative to the RBR. Also, the other term of the "relative to RBR" is the `handle` element inside the SVG of the hint, if there is any. Otherwise, it is the center of the bounding rectangle of the whole hint, just like for RBR.
- _there can be multiple RBR's_ when lines are split; but the logic is the same. In this case we will use the same logic for each single RBR, thus effectively multiplying the hints (except when they are placeholder hints, in which case they are displayed only for the first RBR). Anyway, this is an implementation detail; the logic stays the same, as we want to "cover" the RBR.
- note that there can be a _displaced RBR_ using other nodes than those affected by the operation being rendered. This is not strictly of interest for the hint renderer once it has got its reference nodes. It is just that in this case they are taken from elsewhere.

(2) optionally, hint designers might want to alter this default behavior, changing the calculated size (via `scale`) and/or position (via `offsetX` and `offsetY`). In this case, we first scale and then offset the hint as specified.

(3) finally, hint designers might add a rotation. This is applied last.

A special case is the text _placeholder hint_. When this hasn't the `fit` class, this means that we no longer use the fit-to-RBR logic described above; rather, we let the text be drawn character by character, just like for base text or added text. Once this is done, the bounding rectangle including the whole text (all the characters drawn) will be the hint's size. The hint's position instead is defined as above; and the same holds for scale, offset, and rotation.

The **hint's size** is defined by this logic:

1. the hint SVG `g` element is created;
2. its transformations, if defined, are applied, thus preparing it;
3. if it's a placeholder hint, the first `text` element descendant of the placeholder element gets its text dynamically calculated (from the specified operation's feature), and the size is adjusted accordingly, as described above about placeholder elements;
4. the bounding rectangle for the resulting `g` element is calculated;
5. the hint's handle coordinates are calculated according to its handle element, when present; if not present, the center of the bounding rectangle calculated in the previous step is used instead.

Then, **positioning hints** happens as described about [added elements rendition](#added-elements-rendition).

### Hint Animation Property

The hint's `animation` property contains:

- the JS code using the GSAP library for animating the hint's SVG, so that it gets an "enter" animation.
- the identifier of a preset animation JS code using the GSAP library for animating the hint's SVG, prefixed by `#`. So, if the string starts with `#`, it is assumed that it just contains the ID of a preset animation which must be retrieved to get the corresponding JS code. Such preset animations can be defined in the component's settings. Of course, whatever the way used to get it, in the end what we have is JS animation code.

> We use GSAP for animations because it's robust and powerful, and has many powerful plugins available. Note that while plugins first were limited to paid subscriptions, they are now _freely available_ for everyone. All what is required to use a plugin is registering it once in code, e.g.:

```ts
// register a plugin for use
gsap.registerPlugin(DrawSVGPlugin);
console.log("DrawSVG plugin registered:", gsap.plugins.drawSVG !== undefined);
```

The GSAP animation targets the hint's root `g` element, i.e. the whole hint. Note that the rendering component is a custom web component, so that it uses Shadow DOM and we thus need to _explicitly provide a reference to this element_ to the GSAP code (otherwise, GSAP would not be able to use `getElementById`). So, the rendering component:

- creates the hint's `g` element.
- creates a JS function wrapping the JS animation code got from the hint, and receiving these parameters:
  - `gsap`: the global instance of the GSAP library, defined once outside this JS code;
  - `hintEl`: the created hint's root `g` element;
  - `rootEl`: the root `svg` element of the whole text rendition area, should it ever be required by the GSAP animation code.

💡 As a reference, see:

- [GSAP Documentation](https://greensock.com/docs/)
- [DrawSVG Plugin](https://greensock.com/docs/v3/Plugins/DrawSVGPlugin): plugin for animating SVG.

### Hint SVG Rendition

The SVG content of each hint is positioned and sized according to the reference bounding rectangle (RBR), like described about [added elements rendition](#added-elements-rendition).

The rules for sizing and positioning a hint's SVG are designed so that users who create hints can easily predict their outcome and animation:

1. the **hint size** is equal to that of its reference bounding rectangle, for hints which do not include a placeholder element. Once calculated in this way, the size can then be changed via its `scale` property, when this is set to something different from 1. If a hint margin is defined in settings (`hintMargin`), a margin is systematically added to the resulting hint size. For instance, if hints margin is set to 2, a hint has `scale`=1.1, and its reference bounding rectangle is 200x50, this means that the hint will be first scaled to 220x55, and then it will get a 2px margin on each side, whence a final size of 224x59.
2. the **hint position** is relative to its reference bounding rectangle, as specified in its metadata. As for the visuals representing by the SVG code in the hint, its reference point for positioning relative to its reference bounding rectangle is given by its "handle" (see below about the `svg` property of a hint object).

#### Displaced Hints

Hints, like added text, may be **displaced**. For instance, it happens that a replacement text is written not above or below or to the side of the replaced word, but far from it, e.g. below the last line of the text, just because there was space in that position; and then some other hint (e.g. a box around text, an asterisk, etc.) virtually connects the hint to its text.

In these cases, the hint uses a different RBR, which is explicitly defined in its `displacedRefSpan` property. This has value `IDxN`, where `ID`=node ID (the node must be a base text node) and `N`=count of chars to include starting from it, to be used as the RBR instead of the default (computed) one. For the rest, the rendering is exactly the same.

> The limitation about the displacement reference nodes to base text nodes only derives from the fact that base text nodes are the only nodes where identifiers are granted to be continuous. Node IDs are numbers progressively incremented, which implies that when first creating text nodes, they all belong to the base text and thus get created all at the same time. This ensures their IDs correspond to the ordinal position of each character in the base text. Later, operations might well scramble the order of nodes, so that we can no longer count on the fact that the node after a node with e.g. ID=3 has ID=4. So, this limitation simplifies the computation of RBR for displaced nodes, and should not be an issue because displaced hints in real sheets always refer to base text.

### Designing Hints

Hints can be freely replaced by others designed by users. The whole component is designed to allow for maximum flexibility and customization, and hints play a special role here because they can be customized not only for each operation type, but also for each single operation (based on its ID).

To this end, the hints logic is designed to be very predictable and do most of the math. Users should just be able to design their hints and animations, and copy-paste their code into settings. The logic by which hints are drawn is designed to be as simple as possible so that users can predict the outcome when designing their custom hints.

The main points for drawing, sizing and animating hints are:

- as for sizing, the initial size of the hint `g` root element is fit to the size of its reference bounding rectangle. So, the user should be able to say that given the reference text that he sees, if using the default `scale`=`1` this means that the calculated size will be exactly that of the reference text bounds. The `g` root element will thus have the same width and height of the reference text rectangle. If instead the user sets `scale`=`1.1`, this is 110% of the bounds. Anyway, for more flexibility, we can make scaling more flexible replacing `scale` with `scaleX`=scale X only and `scaleY`=scale Y so we can transform with a non-uniform scale.
- scaling should not affect the handle, which means that, we need first to scale, and then to position according to the handle. Each relative position like nw, n, ne, etc. must be honored with reference to the handle. So if we have a rectangle in the hint, and its handle is the mid vertical point of its right edge, we assume that this rectangle will appear right before its text, on its left, vertically centered with reference to it; even if we want it scaled to be a bit larger than that text, e.g. both `scaleX` and `scaleY` = `1.1`.
- then, after scaling and positioning, the user might want to slightly modify the position using the offset, or rotate the result. It would be like nudging a rectangle after having drawn it where it belonged.

So, the drawing process for hint's SVG should be:

1. compute the size of the hint with reference to the text bounds, according to `scaleX` and `scaleY` and hint margin.
2. reposition the resulting drawing (the `g` root element of it) according to its handle, whatever its computed size. If there is no element with ID=handle, just use the center of the root `g` element as the handle.
3. adjust the positioned hint `g` root element by `offsetX`, `offsetY`, and `rotate`.

This would fit a scenario like this:

1. the user draws a rectangle to represent the selection of a text to move.
2. scale is set to `1.1`, because he wants to enclose the text in it, so this makes it 110% of the enclosed size. Position is `o` so that scaling will not pan it and we will have a rectangle fully including another rectangle sharing the same center.

Here, the user expects to see a rectangle slightly bigger than the one of the reference text, fully enclosing it. This is clear from the parameters and from the drawing process depicted above.

### The Design Canvas and the Sentinel Rectangle

Every hint is drawn on a virtual **design canvas** whose size is fixed (set in settings, default=300×100). The renderer scales the hint's `<g>` root element so that this canvas maps exactly onto the reference text bounds (the RBR), then centers it according to the `position` property and shifts it by any `offset`. The scale factors are computed by dividing the RBR dimensions by the `<g>` element's own bounding box (`getBBox()`).

Note that `getBBox()` reports the tight geometric box around the _actual drawn content_, not the 300×100 canvas. If the visible elements do not touch both edges of the canvas in a given axis, the bounding box in that axis is smaller than the intended 300×100, and the computed may be not what you expect. The worst case is a single horizontal line, which has `height=0`: the renderer cannot compute `scaleY`, falls back to 1, and the line ends up at the vertical center of the text regardless of where it sits in the design canvas. For example a line drawn at `y=100` (bottom of the canvas) renders as a strikethrough instead of an underline.

So when you want the SVG canvas coordinates to be meaningful, always add a **sentinel rectangle** as the first child of the root `<g>`:

```xml
<g>
  <rect x="0" y="0" width="300" height="100" fill="none" stroke="none"/>
  <!-- your actual design content here -->
</g>
```

This guarantees `getBBox()` always returns `{x:0, y:0, width:300, height:100}`, so both scale factors are computed correctly and the hint appears exactly where the canvas positions it.

Instead, omit the sentinel when the content is meant to self-fit the RBR; in this case you will use position and offset as the sole controls for placement.

Hints whose visible content already spans the full canvas — two diagonal lines from corner to corner, a border rectangle, three horizontal lines top/middle/bottom — do not need the sentinel.

> Note: the sentinel rect has `fill="none" stroke="none"`, so it is completely invisible and does not interact with pointer events. Its sole purpose is to anchor the bounding box. Wipe animations that select `rect` elements via `querySelectorAll` will include it, but since it has no stroke, DrawSVGPlugin has nothing to animate on it and simply skips it.

As a reference, see the documentation about the [GSAP Easing Visualizer](https://greensock.com/ease-visualizer/).

Users would just open a new CodePen, copy-paste the template code for HTML, CSS, JS, paste their hints in the map, and edit them at will. When complete, the map would be copied back into the code using the component.

## Drawing Logic

The general drawing logic for the entities rendered by this component is outlined below. An additional feature must be first introduced: the "solid" feature. When drawing hints or added text characters, there are two possible behaviors:

1. **default**: the default behavior is to just draw the element as its position and size dictates, initially hidden (opacity=0) if it has an animation, which immediately after reveals it, with _no_ preliminary adjustments.
2. **solid**: the "solid" behavior, which must be opted in, adds a preliminary adjustment before following the default one, to make room for the element to be rendered. When this element is "solid", we must ensure there is enough room for it to be rendered without overlapping any surrounding elements. This means shifting the surrounding elements on overlap; and in turn, this implies moving all the elements in the rendered text so that we approximately preserve the previous layout. The process of making room for the new element while preserving the general layout is here named **spreading**. An added element is solid when:
   - it's a hint (=an added `g` element) and has property `solid`=`1`, not overridden by feature `r_h-solid`=`0`.
   - it's an added `text` element having a feature `r_t-solid`=`1`.
   - in all other cases, it is NOT solid. This is consistent with the "ink and paper" analogy, where moving the existing signs on paper would be materially impossible.

Essentially, spreading avoids that the newly added solid element overlaps with any of the existing elements, making room for it in such a way that it best preserves the relative positions of all the elements. It is like throwing a stone in a pond: thestone is the new solid element, and the waves originating from the stone move all the existing objects around it, like floating leaves, by making more room at the center.

🎥 This spreading dramatically changes the whole text layout, so the component here must shift all the affected elements using a transition effect **animation**, where elements smoothly move to their new position, both on the X and Y axis, rather than "jumping" abruptly to it. The timing for this transition, which like all animations should be based on GSAP, is defined by setting `spreadTime`. Also, this implies that when navigating back (and thus removing the added solid object), this spreading must be reverted so that all the elements restore their previous position (always via another animation).

So, the **rendition logic** is:

1. base text is drawn by adding 1 `text` SVG element per character, possibly animating each character with the "enter" animation defined in settings when there is one (in general, "enter" animation means that the element starts hidden, i.e. with opacity 0, and then opacity gets animated in various ways).
2. whenever moving to another version (whose output tag points to its operation):
   1. the RBR's (1 or more, when reference text is split into 2 or more lines) are computed.
   2. if there is a `r_hints` feature, for each RBR, each hint is fetched from settings (`hints` map, keyed by hint ID) and if found:
      1. apply _spreading_ to SVG elements when it has a `solid` feature with its animation and wait for it to complete.
      2. draw the hint, with its "enter" animation when this is specified in its `animation` property.
   3. if the operation has added text (remember that each newly added node has an `opid` feature with the ID of the operation which added it, and a trace feature `$seg-out`):
      1. apply _spreading_ to SVG elements (added text always behaves as a "solid" element) with its animation and wait for it to complete.
      2. draw the text, character by character with the setting's animation for each character, exactly like for the base text.
   4. finally, if any of the SVG elements has fallen off the visible area of the text rendition, which may well happen for spreading, calculate a new pan and zoom to fit all the elements, and then use an animation to transition between the current pan and zoom to the newly computed one. Using a transition here is essential to avoid an abrupt change in size and position; we need to interpolate towards them, so that we preserve the smooth transformation represented by the new version and all its animations.

## Component Design

### API

The component API is defined by its input properties (to be bound by consumer code) and output events:

- **input**:
  - `settings` (of type `GveRenditionSettings`). The [settings](#component-settings) for the component.
  - `data` (of type `CharChainResult | undefined`): the data representing the result of executing operations in the snapshot model.
  - `versionTag: string | undefined` property with the tag of the version to be displayed. When not specified, the component just starts with the first version (the base text, tag `v0`).
- **output**:
  - `nodeHover` event fired when user hovers on a specific character node. This will provide the hovered node structure and all the data the handler might find useful to have for handling further interactions (e.g. show more data from metadata of that node), including coordinates, bounding rectangle, etc.
  - `nodeClick` event fired when user clicks on a specific character node, as above.
  - `versionTagChanging`: event fired when the version tag is about to change, before starting its change.
  - `versionTagChange`: event fired when the version tag has changed, after all the animations related to it have completed.

**Navigation** across text versions is managed via the [toolbar](#component-ui-toolbar-area) (or the corresponding shortcut keys). The main functions are:

- move to previous/next version.
- move to previous/next staged version, through all the versions which are included between the current one and the next staged version (if any).
- move to first/last version.
- slideshow, which automatically moves from first to last version, and possibly loops endlessly when the last version has been reached.

The **shortcut keys** are: left/right arrows (previous/next version), Home/End (first/last version), digits 0-9 (go to that version), `+`/`-` (zoom in/out), Ctrl+0 (reset zoom). They are received from the whole document, but apply only while the focus is inside the component, or nowhere in particular (e.g. after clicking the rendition picture, which is not focusable); so, keys pressed in other components of the host page (e.g. arrows in a text view or list) are left to them. They are also ignored in editable fields, when another handler already handled the key, and with Alt, or with Ctrl/Cmd except Ctrl+0, so that browser and application shortcuts keep working.

When navigating:

- before starting the navigation, fire `versionTagChanging` with the current version tag and the next one. If there are any [hilites](#text-hilites), remove them (fading them out).
- once navigation has completed with all its animations, fire `versionTagChange` with the current version tag and the previous one.

Note that the diplomatic focus of the rendition implies a fundamental **difference** in navigation:

1. when navigating **forward**, we only _add_ elements (additional text, i.e. `text` SVG elements; or hints, i.e. `g` SVG elements). Once added, they are there to stay, and get inherited by all the following versions.
2. when navigating **backward**, we must:
   1. _remove_ the elements which were added (if any) by the last operation. This is why we designed the SVG elements to carry a version tag in their `class` attribute. This way, we can easily determine which were the elements added in the last step, whatever their origin, and just _animate_ them out. So, when navigating backward, we do not simply remove added elements: when setting `backwardFadeOutTime` is not 0, we _first_ fade them out, and _then_ remove them. When instead this setting is 0, we just remove the elements with no animation.
   2. _undo the spreading effect_ by reversing its animation (unless setting `spreadTime` is 0, meaning that spreading is not animated).

So, on forward movement we add more elements; on backward movements we undo our additions, one version at a time.

### Component Settings

Component settings are modeled in a `GveRenditionSettings` class; a `DEFAULT_SETTINGS` constant then provides defaults for the component. Settings are passed via binding to the web component's `settings` property.

For the settings, see [settings.ts](../src/settings/settings.ts).

> Display settings have corresponding [text rendition features](#text-rendition-features) which may override them locally for single portions of text.

### Component UI

Wherever possible the web component uses standard _CSS variables_ (all prefixed with `--gve-`) instead of literal values to support theming.

**Light and dark themes**: the component follows the `color-scheme` it inherits from the host page, i.e. the light or dark theme of the consumer app (e.g. Angular Material M3 themes set `color-scheme: dark` for dark mode). Its default colors are defined via CSS `light-dark()`, so they switch as soon as the page's color scheme changes, without re-rendering. When the page sets no color scheme, the light colors are used. To force a scheme for the component only, set it on its element, e.g. `gve-snapshot-rendition { color-scheme: dark; }`.

Any `--gve-*` color variable, when set, overrides the default in both schemes: so to customize a color for each scheme, set it with `light-dark()` too, e.g. `gve-snapshot-rendition { --gve-toolbar-bg: light-dark(#eee, #222); }`. The main variables are:

| variable | use |
| --- | --- |
| `--gve-text-color`, `--gve-text-secondary-color`, `--gve-placeholder-color` | text colors (the text color is also inherited by icons) |
| `--gve-toolbar-bg`, `--gve-button-bg`, `--gve-button-hover-bg`, `--gve-button-active-bg`, `--gve-border-color` | toolbar and buttons |
| `--gve-primary-color`, `--gve-primary-dark`, `--gve-on-primary-color` | accent color, its hover, and the text on it |
| `--gve-text-pane-bg`, `--gve-versions-list-bg`, `--gve-details-bg`, and their `-header-bg` variants | panes |
| `--gve-canvas-bg` | the text rendition canvas (default: `--gve-bg-color`, or `#fafafa`) |
| `--gve-glyph-bg` | the glyph preview in the details (default: the canvas color) |
| `--gve-version-color` | set by the component on each version link, with its version color |
| `--gve-version-link-text`, `--gve-version-link-disabled-text` | the text of version links, on their version color |
| `--gve-diff-insert-bg`, `--gve-diff-insert-text`, `--gve-diff-delete-bg`, `--gve-diff-delete-text` | text diff |

The **text rendition canvas** is a special case: it represents the page of the text, whose colors (text, hints) come from the rendition settings, black text by default. So it stays light in both schemes, unless `--gve-canvas-bg` (or `--gve-bg-color`) is set: when using a dark canvas, set the colors in the rendition settings accordingly. The same holds for the version colors, which are always light (pastel): the text of version links is always dark.

The component UI contains these areas:

- the **toolbar** area. This contains navigation and other commands.
- the **text rendition** area. This is the main area, which takes most of the available space.
- the **versions list** area. This lists the versions generated for the snapshot text and can be collapsed.
- the **version text** area. This contains the plain text for the currently selected version, and can be collapsed.
- the **details** area. This contains details about the current selection, and can be collapsed.

These areas are part of a **responsive** CSS grid layout, which adapts to the available size. In it, each region covers an area. In a normal layout, grid areas are placed in this way:

- row 1: toolbar at top, full width.
- row 2:
  - versions list at left, like a sidebar (collapsible).
  - text rendering at right, taking all the remaining space.
- row 3:
  - version text at left (collapsible).
  - details area at right (collapsible).

When areas are collapsed or expanded, the others adjust accordingly.

When the available width is too small, the areas are repositioned so that each occupies a full row, as follows:

- row 1: toolbar.
- row 2: text rendering.
- row 3: versions list.
- row 4: version text.
- row 5: details.

This diagram shows the general UI layout:

```txt
+----------------------------------------------------------+
| toolbar area                                             |
+----------+-----------------------------------------------+
|versions  | text rendition area                           |
|list area |                                               |
|          |                                               |
|          |                                               |
|          |                                               |
|          |                                               |
|          |                                               |
|          |                                               |
|          |                                               |
|          |                                               |
|          |                                               |
+----------+------------------+----------------------------+
| version text area | toolbar | details area               |
+- - - - - - - - - - - - - - -+- - - - - - - - - - - - - - |
| text A                      |                            |
|                             |                            |
+- - - - - - - - - - - - - - -|                            |
| text B                      |                            |
|                             |                            |
+- - - - - - - - - - - - - - -+                            |
| text C                      |                            |
|                             |                            |
+-----------------------------+----------------------------+
```

> The general layout is managed with the help of the [Golden Layout](https://golden-layout.com) library for robust panel resizing. A reset layout button can be used to reset the layout to its default.

⚙️ **Golden Layout Implementation Details**:

**Library**: [Golden Layout v2](https://golden-layout.com) (`golden-layout@2.6.0`), replacing the previous Split.js. It manages the four resizable panels via absolute pixel positioning, emitting typed resize events for each panel.

**Registered panel types** and their default sizes:

| Component type  | Position          | Default size | Header                                |
| --------------- | ----------------- | ------------ | ------------------------------------- |
| `VersionsList`  | left, top row     | 15 % width   | shown                                 |
| `TextRendition` | right, top row    | 85 % width   | **hidden** (acts as fixed background) |
| `VersionText`   | left, bottom row  | 60 % width   | shown                                 |
| `Details`       | right, bottom row | 40 % width   | shown                                 |

The root layout config is `column → [row (60 %), row (40 %)]` where each row holds two components. The full default config is returned by `getDefaultLayout()` in `gve-snapshot-rendition.ts`.

**Shadow DOM CSS injection** (critical): GL normally injects its styles into `document.head`, which is blocked by Shadow DOM. The fix is to inline GL's base CSS and an adapted theme in `src/layout/golden-layout-styles.ts` as a TypeScript string constant, then include it in the component's `getStyles()` method so it is injected into the Shadow Root's own `<style>` element. When upgrading GL, update that file from the package's `dist/css/goldenlayout-base.css`.

**`resizeWithContainerAutomatically = true`** (critical): GL defaults this flag to `false`, meaning its internal `ResizeObserver` callback is a no-op. Without setting it to `true` before calling `loadLayout()`, GL reads the container size once (potentially 0 if flex layout has not settled), never corrects itself, and all panels stay invisible.

**Timing issue** (critical): the consumer often sets `data` synchronously before GL's `requestAnimationFrame` initialisation fires. `renderContent()` guards against this with `if (!this._svgContainerEl?.isConnected) return` — it defers rendering until the SVG container is actually inside a GL panel in the live DOM. After `loadLayout()` completes (panel factory functions have run, SVG is connected), `initializeGoldenLayout()` explicitly calls `renderContent()` if data is already loaded.

**Stale localStorage config** (critical): GL emits `stateChanged` during `loadLayout`, which can save an empty or partial `ResolvedLayoutConfig`. On the next load, this is silently accepted by GL and produces an empty layout. Before trusting any saved config, validate it with `(raw as any).resolved === true && (raw as any).root !== undefined`; discard and clear localStorage otherwise. The old Split.js format (`{ main, bottom, vertical }`) passes this check and must be caught too.

**Layout persistence**: panel sizes are saved to localStorage under key `"gve-snapshot-rendition-layout"` whenever the `stateChanged` event fires. On startup, the saved `ResolvedLayoutConfig` is loaded (subject to the validation above); on failure the default layout is used and the key is cleared.

**Factory functions**: each panel type is registered with `registerComponentFactoryFunction` before `loadLayout` is called. Factory functions receive a `ComponentContainer` and append the pre-built DOM element (e.g., `this._versionsListEl`) to `container.element`. The TextRendition factory also subscribes to the container's `resize` event and calls `panZoomInstance.resize()` inside a `requestAnimationFrame` to keep the SVG viewport in sync without thrashing layout math.

**Control height** is controlled in three layers (highest to lowest priority):

1. **External CSS** targeting the custom element directly:

   ```css
   gve-snapshot-rendition {
     height: calc(100vh - 60px);
   }
   ```

2. **CSS custom properties** set inline or in a stylesheet:

   ```html
   <gve-snapshot-rendition
     style="--gve-height: 1200px; --gve-min-height: 700px;"
   ></gve-snapshot-rendition>
   ```

   | Variable           | Default | Meaning                         |
   | ------------------ | ------- | ------------------------------- |
   | `--gve-height`     | `900px` | Initial height of the component |
   | `--gve-min-height` | `600px` | Minimum height (floor)          |

3. **Built-in default** (`900px`) when neither of the above is set.

The `:host` element uses `height: var(--gve-height, 900px)` and `min-height: var(--gve-min-height, 600px)`. `.gve-container` fills it with `height: 100%` and is a flex column: fixed toolbar → `#gl-container` (`flex: 1`).

**Bottom drag handle** (`#component-resize-handle`): an absolutely-positioned 6 px bar at the bottom of `.gve-container` (cursor `ns-resize`, styled like GL's own splitter bars). Dragging it sets `this.style.height` on the host element directly, which overrides the CSS variable default for the current session; GL's `ResizeObserver` (via `resizeWithContainerAutomatically = true`) then reflowes all panels automatically. The logic lives in `setupBottomResizeHandle()` in `gve-snapshot-rendition.ts`.

**Panel-level resize handles** in `VersionTextArea` and `DetailsArea` (`.version-text-resize-handle`, `.details-resize-handle`) are hidden via `display: none` in the component styles. They were designed for the old Split.js layout and conflict with GL's panel management. GL's own splitter bars resize the panels instead. The sub-panel handles inside `VersionTextArea` (for sizing the A/B/Diff text panels relative to each other within the GL panel) remain active.

#### Component UI: Toolbar Area

The toolbar area contains a toolbar with these buttons and labels:

- at the right edge, the **current step** version tag (e.g. `v0`) and position (e.g. `1/N` where `N` is the total of all versions). If the step is a _staged version_ (=the text has a `version` feature), also display the `version`'s value and emphasize this with a different background or similar accent hints. Also, if the step was generated by an operation with a `groupId` property, display it too. All the other buttons are stacked horizontally from the left edge.
- navigation buttons (disabled when not applicable):
  - **move to next version**.
  - **move to previous version**.
  - **move to next staged version**. This goes through all the versions up to the next staged version (if there is any after the current version; else it's disabled). It is equivalent to a slideshow from the current version to the next staged version.
  - **move to previous staged version**. As above.
  - **move back to first version**.
  - **move forward to last version**.
  - **start/stop slideshow**: when slideshow is on, the component moves forward automatically one version after another after a specified time interval. When done, you either stop or cycle according to the settings. Intervals, cycle (loop) and other relevant parameters must be read from component `settings` (`slideshowInterval`, `slideshowLoop`, `slideshowDelay`). Of course, during slideshow the manual navigation controls (in this area and also in other areas involving navigation like the [versions list area](#component-ui-versions-list-area)) should be disabled.
  - **toggle slideshow reverse**: when on, the slideshow runs reversed, from last to first version. Disabled when slideshow is running.
  - **toggle auto-forward on group** (see below).
  - **time mode**: cycles among the 3 [time modes](#time-modes) at each click: _normal_ (button not highlighted), _compressed_ (highlighted), and _zero_ (highlighted, with a small `0` badge).
- display buttons:
  - **zoom in**.
  - **zoom out**.
  - **center and fit**.
  - **download** the current rendition (the root `svg` element of the text rendition area) as an SVG image.
- custom buttons:
  - an optional set of **custom buttons** whose icons, labels, tooltips and callback actions can be defined in `settings` (`customButtons`; `disabledButtonIds` is used to disable any of these custom buttons).
- between the left row of buttons and the right current step indicator, the value of a global `log` feature from the last executed operation is displayed. This is because the `log` feature is meant to describe the function of the operation, and thus it can be useful for users to immediately see at a glance what the operation just executed did, when this log feature is available.

> Buttons and other controls in the toolbar reflow when there is not enough horizontal space.

Additionally, often some sequential operations are **logically grouped**. In this case, they all share the same value of their `groupId` property. To take this feature into account as an option, the `autoForwardOnGroup` setting can be used: when it is true, and user moves to a version generated by an operation belonging to a group (i.e. having its `groupId` property defined), the component automatically continues to move forward to the next version until the next version belongs to the SAME group ID. This is done so that when the user moves to a next version, but this version logically belongs to a group, the movement automatically continues (after the delay already set for slideshow), until the group is complete, and then stops at the output of the last operation belonging to it. This is just like starting a slideshow and stopping it when the version output by the last operation belonging to the same group has been reached.

#### Time Modes

The time mode (`RenditionTimeMode`, set with the toolbar button, or with `setTimeMode(mode)`; `getTimeMode()` gets it) defines how much time navigation takes:

- **normal**: each operation plays its animations (hints, added text, prolog panning), removing versions fades them out, and hilites fade in and out; the slideshow and auto-forward wait for `slideshowInterval` between versions.
- **compressed**: no animations: navigating to any version renders all the operations up to it in their final state right away, panning (prolog) at once when needed, and removes versions and hilites at once. The slideshow and auto-forward still wait for their interval between versions, so that users can follow them.
- **zero**: no time at all. Like compressed, and in addition:
  - **start slideshow** goes straight to the last version (or the first one, when reversed), without intervals (and without looping);
  - with auto-forward on group, moving forward to a version of a group goes straight to the last version of the group (`getGroupEndIndex` in `src/utils/time-mode.ts`);
  - only the last operation rendered pans the view (prolog) to show what it renders: intermediate operations, whose result is not shown, do not pan.

  So, whatever the navigation (toolbar buttons, versions list, keyboard shortcuts, or the `versionTag` property), you get the final rendition of the target version at once. This is useful while editing, when you often just want to check the result of the last operation. Entering zero mode stops a running slideshow, or a pending auto-forward.

The legacy `setCompressedTimeModeEnabled(enabled)` sets the mode to compressed (true) or normal (false); `getCompressedTimeModeEnabled()` is true in compressed and zero modes. Events (`versionTagChanging`, `versionTagChange`) are fired for each operation rendered, in all modes.

#### Component UI: Text Rendition Area

The text rendition area is a drawing surface based on SVG. It has a root `svg` element and its content is totally defined by data and programmatic actions on it, as described in the first part of this document.

At any time, users can freely **zoom** and **pan** the whole text rendition area with these actions:

- zoom in/out;
- pan in any direction;
- size the whole text rendition area to fit.

This implies that all the rendering operations involving computations about SVG size and position must be properly adjusted for the current zoom and pan.

#### Component UI: Versions List Area

This area can be collapsed.

The versions list is a collapsible area which contains the list of all the versions in the snapshot, in their order of generation (as defined by the component's `data`). The list contains 1 item per version, with its tag and (when specified) staged version tag (from the `version` feature). For instance, it might look like (assuming that `v2` corresponds to staged version `alpha` and `v4` to staged version `beta`):

```txt
1. v0
  2. v1
3. v2 `alpha`
  4. v3
5. v4 `beta`
```

Non-staged version different from `v0` are indented in this list. Also, for all the versions which were output by an operation belonging to a group (an operation with a `groupId` property), a suffix equal to that group ID is appended to the tag, with a different style. This makes it clear that a set of versions belong to a consistent set of operations which logically belong to a single action. For instance, if I have 2 annotate operations which add a number on top of two words, followed by a swap operation which swaps these two words, all these 3 operations may belong to the same group, meaning that they are all part of a macro-action representing a swap.

A **staged versions only** option is available here to toggle the visibility of intermediate versions: when on, the area will just show the staged versions, without the intermediate ones. This option is not available if no staged versions are present.

As for its **logic**, the list always shows all the versions (including or excluding the intermediate ones according to the "staged versions only" option), with this behavior:

- **hilite on click**: all the versions from v0 to the currently displayed version are hyperlinks. When clicking on them, [hilites](#text-hilites) will be toggled on for the clicked version. When clicking it again, these hilites will be toggled off. Also, hilites are always toggled off before moving to another version.
- **navigate on button click**: a button with a horizontal arrow before each version tag can be clicked to navigate to that version. So, this button is disabled when equal to the currently displayed version.

Each item is **colored** according to this logic:

- if the component's `versionColors` setting explicitly specifies a color for any given version tag, just use it. This setting is an optional map whose key is the version tag (e.g. `v1`) and the value is a color value.
- else, use an automatically generated colors palette, which must be created once whenever the component data changes.

The automatic palette must be created as follows:

- colors must be _pastel, light colors_ which do not stand out nor risk to interfere with other colored SVG elements. Yet, they must be clearly visible.
- colors must be picked with an algorithm which maximizes their _visual distinction_, so that it's not possible to confuse them. Think about what we do when generating a palette for drawing a chart, where each series gets a pastel color which must be clearly distinguished from all the others.
- the logic linking a specific color with a specific version tag must be _idempotent_: given a version number (`v0`, `v1`, etc.), the same color should always be generated for it. This allows reusing the palette generator for other purposes connected to colorizing version tags. Consider that at most a snapshot will include some tens of versions, so we are not going to have hundreds of different colors.

##### Text Hilites

A single version at a time in the versions list can be selected by clicking on it. When selected, the component should add hilites to all the text elements included in that version. These elements are determined as follows:

- the element must be an SVG `text` element with `class` including `node`.
- the element `id` attribute numeric value must be included in the list of node IDs present in the selected version. Snapshot result in component data provide the list of nodes in each version, with their IDs. For instance, if a version `v4` includes nodes with IDs 1,3,10, then we will match all SVG `text` elements in the rendition text area having `id`=`n_1` or `n_3` or `n_10`. This means that all and only the text elements present in that version should be hilited: we are hiliting the version's text, which effectively results from combining all the text inherited from previous versions with that added up to the current version.

To make them visible without hiding their content, hilites are rendered as colored **SVG rectangles** at the very back (lowest z-level) of any other elements in the text rendition area. Their characteristcs are:

- the hilite rectangle **fill color** is the same color computed for that version, as specified above.
- the hilite rectangle **size** is equal to the bounding box of the SVG `text` element corresponding to each hilited node.
- the `hilitePadding` setting in component's settings increases the hilite rectangle **size** by its amount (expressed in `px`). This makes it a little bigger, which can be useful when content might hide the background hilite rectangle. In this case, recalculate the hilite rectangle position so that it is both vertically and horizontally centered with reference to the bounding box of the SVG `text` element corresponding to each hilited node.
- the hilite rectangle **position** is equal to that of the bounding box of the SVG `text` element corresponding to each hilited node, adjusted for centering it when `hilitePadding` is used.

Hilites rectangles are generated all at once, and they should **fade** in with an animation, all at the same time; and fade out when removed, in the same way. The duration of this animation is given by setting `hiliteFadeTime`. As always with animations, we use GSAP.

Hilites are removed automatically whenever you move to another version (first they will fade out, then we will proceed with move -- so we must check whether hilites are present before moving).

#### Component UI: Version Text Area

This area can be collapsed.

The version text area contains the multiline **plain text** corresponding to the _currently displayed text version_ (as already remarked, lines are ended by LF characters, which have their corresponding text node in the output data, just like any other character). So, this area is updated whenever we move to another version. The generated text of each version is got from the `result` property in result data.

When the text is too long, scrollbars will appear (horizontal scrollbars can appear only when word wrap is off).

The reason for this area is to help users read the rendered text. This rendition is focused on a diplomatic representation ("ink and paper"), which might not always immediately readable to end users. For instance:

- a deleted text may (or sometimes may even not) be annotated by some hint, but nonetheless it stays there: whatever the component adds to the text rendition surface, it stays there forever, for all the successive versions. If I write "In this test" on paper, and then add a stroke on "In" because I want to mean that it must be deleted, all what I do visually is _adding_ a sign, hinting at its deletion: yet, the text for "In" stays there. Having a text pane which shows the plain text corresponding to the outcome of the corresponding operation provides the text to be read, and thus the key to interpret what is displayed on the text rendition area.
- when two words are moved or swapped by means of arrows or numbers annotated above them (e.g. "2" and "1" on two words meaning that the second one should be swapped with the first one), the text stays the same, but it should be _read_ in a different order, as suggested by its visual hints. Here too, having a text pane clearly shows the way text is meant to be read.

This implies that the text elements on the component will accumulate, and will not be necessarily in synch with the node elements of each version; there will surely be in synch with all the nodes from that version, but there will be also all the nodes added before it. This is why we are also adding the version text area: its task is to show the resulting text, which corresponds to the nodes in the targeted version, but in many cases will not correspond to the text elements on the component text rendition surface.

This area is structured into 1 toolbar and 3 resizable sub-panels below it, one on top of the other:

- **text-A panel**: the first sub-panel contains the current text. Let us call it "text A".
- **text-B panel**: a second sub-panel contains the previously displayed text, in a grayish color. Let us call it "text B".
- **diff panel**: a third sub-panel contains the diffing between texts B and A, or A and B, when toggling diff directions. The diffing is computed via the `fast-diff` library, which is open-source, light and very popular.
- the **toolbar** here contains buttons for the following actions:
  - **copy all text**: copy the currently displayed text to the clipboard.
  - **toggle word-wrap**: toggle word wrap for text.
  - **increase font size**.
  - **decrease font size**.
  - **pin previous text**: when pinned, the B text never changes until the pin is toggled off. This allows comparing a selected, pinned version of text with another one.
  - **toggle diff directions**: toggle the direction for diffing from B to A (default) to A to B and vice-versa.
  - **collapse** the whole area.

The purpose of these panels is to immediately show what changed in the text from the previously displayed version to the current one. Pinning text B also allows comparing texts from two chosen versions.

#### Component UI: Details Area

This area can be collapsed.

The area contains metadata interactively displayed when navigating across versions, and when hovering elements in the rendered text area.

The area has these sections:

(1) depending on the **current version**:

- inside a box for the operation (like a fieldset):
  - operation: the summary of the operation which generated the current version. This is generated by a function passed to the component `opSummaryFn` setting. If not set, the summary is just equal to the operation's `dsl` property, when set. The `opSummaryFn` setting receives a JS function which gets the component's data (of type `CharChainResult`), current version tag, and a service object with useful helper methods, and returns an HTML string. This HTML is used as the inner HTML of the summary element in this area.
  - operation features: the list of features linked to that operation.
- inside a box for the version features, labelled with the current version's tag:
  - global features: the list of global features of the current version.

(2) for **each hovered text element** (usually there will be just one, unless text elements overlap; when the same node is present in multiple versions before the current one, we just pick it from the latest version):

- a clone of that `text` SVG element, scaled up to fit a box with size equal to settings `refGlyphWidth` and `refGlyphHeight`.
- to its right, the list of the features attached to the corresponding text node.

> Data about hovered text element is displayed below the operation, but above the global features, because it should be visible even when global features are many as they are visible only when hovering, and thus users could not leverage a vertical scrollbar to reveal them if they were at the bottom.

As for features, wherever they are:

- features are sorted in alphabetical order of their name.
- if the "hidden features" option in this area is checked, all the features are shown; else, all the features whose name starts with regex `^[^_]+_` (i.e. any prefix followed by `_`) are not displayed. This is because by convention all rendition features have a name starting with this prefix (e.g. `r_hints`) and usually we do not want rendition features displayed to end users.
- additionally, when "hidden features" option is not checked, hide all the features listed in the component's `hiddenFeatures` setting (an optional array of strings).

**Pinning**: when hovering on an added text element, its details are displayed. As soon as the user moves the mouse, these disappear. This is expected and correct. Yet, in some cases the user might want to "pin" this information so that it stays there until un-pinned: for instance, to better look at it if the panel is too small, or to copy it. In both cases, he will need to move the mouse, and this will make the information disappear before he can do anything with it. To avoid this issue, the user can click the hovered element to "pin" it.

When the user clicks on an added element, pin the current on-hover display and signal it with a toggled "pinned" button at the top-right corner of the panel appearing on hover and containing the element rendition on the left, and its node features on the right. When pinned, the current information stays there: so hovering elsewhere does nothing. When the user un-toggles the pin by clicking the button in the details panel, resume the original behavior: whenever the mouse hovers, the on-hover display changes.

## Example

The request and response to and from backend for this example are available at these links:

- [request](sample/request.json)
- [response](sample/response.json): this is especially useful to have a look at the real output. This corresponds to the `CharChainResult` model:
  - `steps` contains all the transformation steps, each corresponding to a version (except for `v0`). Each step has some metadata of the operation which generated it, input and output version tags, plain text result, set of features (global and per-node), operation's reference node IDs.
  - `chainDump` is just a dump of all the plain text versions of the text.
  - `chainTags` is the list of all the version tags (including `v0`).
  - `taggedNodes` is the list of the nodes present in each version, keyed by version tag. Only nodes present in each version are listed. So, deleted nodes are no longer present in versions after their deletion. Features are listed under `featureSet`: `features` for global features, and `nodeFeatures` for node-specific features, each keyed by version tag + `_` + node ID.

Consider a sheet to be represented by the snapshot model like the one in this image:

![sample text](./img/sample.png)

👉 The **base text** (version `v0`) here is (line ends are represented by LF characters):

```txt
In this test I show all operation
types.
It is not complex nor long.
This too, is another line
```

The image is black and white, but for the sake of the example, assume that:

- the base text was written with black ink by hand A (hands are encoded in the operation's source property).
- a first series of changes were written by another hand B with red ink.
- a second series of changes were written by another hand C with green ink.
- the number at the top-left corner was written by another hand D with blue ink.

The character nodes are shown in this image with their numeric IDs (blue) and indexes (gray):

![sample text characters](./img/sample-chars.png)

> To make them more visible, in this diagnostic view spaces are represented by an underscore, and LF by an arrow.

👉 The **operations** are (each is preceded by the tag of the version it generates, and has a list of features to inject in affected nodes; for brevity we omit hands, which would fit in operation's source metadata):

- `v1`: **annotate** to add features (these are thus [init-features](#init-features)):
  - `r_char-offsets`=`35:x=100 70:x=100` to define indents for lines 2 (starting with character ID 35) and 4 (starting with character ID 70).

- `v2`: **delete** `In` and its space. Features:
  - `r_hints`=`diagonal-stroke`. The ID of a hint representing a diagonal stroke (essentially it will be a diagonal line).
  - `r_fore-color`=`red` (hand A writes with red ink; the hint is assumed to have a placeholder for the color, drawing its value from this property; this way we can reuse the same hint SVG code with a different color).

- `v3`: **replace** `t` with `T` (whose ID will be equal to 95, the next available ID in the snapshot) in `this`, to make it uppercase, as this has become the first word of the sentence. Features:
  - `r_t-position`=`n` (north = top of `t`).
  - `r_fore-color`=`red`.
  - `r_font-size`=`14` (the default being `24`, this is smaller).

- `v4`: **delete** `I` and its following space. Features:
  - `r_fore-color`=`red`.
  - `r_hints`=`diagonal-stroke`.

- `v5`: **add** `s` (ID=96) after `show` (whence `shows`). Features:
  - `r_t-position`=`ne`.
  - `r_fore-color`=`red`.
  - `r_font-size`=`14`.

- `v6`: **annotate** to add features (this operation belongs to group `swap-complex-long` -- belonging to a group has no practical effect, but it is a metadatum which logically groups operations together):
  - `note-interlinear-above`=`1` (the `1` above `long` indicating a change in word order).
  - `r_fore-color`=`red`.
  - `r_hints`=`note` (a hint assumed to display text whose content is defined by a placeholder named `note`).

- `v7`: **annotate** to add features (this operation belongs to group `swap-complex-long`):
  - `note-interlinear-above`=`2` (the `2` above `nor`).
  - `r_fore-color`=`red`.
  - `r_hints`=`note`.

- `v8`: **annotate** to add features (this operation belongs to group `swap-complex-long`):
  - `note-interlinear-above`=`3` (the `3` above `complex`).
  - `r_fore-color`=`red`.
  - `r_hints`=`note`.

- `v9`: **swap** `complex` with `long` (this is represented by the small numbers "3 2 1" above these words and the word between them, which have been added as annotation hints before). Features:
  - `r_fore-color`=`red`.
  - 🚩 `version`=`alpha` marks this version (`v9`) as staged version `alpha`.

- `v10`: **delete** `.` after `types` (this operation belongs to group `add-stuff`). Features:
  - `r_hints`=`diagonal-stroke`.
  - `r_fore-color`=`green`.

- `v11`: **add** space + `AND SOME STUFF.` (IDs=97-113) after `types` (this operation belongs to group `add-stuff`). Note that we could just have inserted this text before the dot after `types` if our purpose was only to get the corresponding output text; but our purpose here is to represent the sheet in its nearly-diplomatic form. In the sheet we have a deletion on this dot, and then a new text with its own dot is added. Here we do the same, with a deletion first, and then an addition. Features:
  - `r_t-position`=`e`.
  - `r_t-offset-y`=`0.4th`. Move the text down so that it aligns to the base text baseline. This is because with position `e` the additional text appears on the right of the RBR, but by default is vertically center, which makes it start on a higher baseline.
  - `r_fore-color`=`green`.

- `v12`: **annotate** `STUFF.` (IDs=107-112, group ID `stuff-hints`) with a box around it (this means that it is being replaced by another boxed text to be added later). Features:
  - `r_hints`=`box` (border around `STUFF`).
  - `r_fore-color`=`green`.

- `v13`: **replace** `STUFF.` with `HINTS.` (IDs=114-119, group ID `stuff-hints`). Features:
  - `r_fore-color`=`green`.
  - `r_t-position`=`n`.
  - `r_t-displaced-span`=`21x7`. This is a displacement for the text being added by this replace operation (`HINTS`): instead of positioning the text with reference to its reference text (`STUFF`), we position it above an area approximately corresponding to `all ope` of `all operations` in the first line.
  - `r_t-offset-y`=`20`: this shifts the `HINTS` boxed text upper.
- `v14`: **annotate** `HINTS` with a box around it, which visually connects this replacement text the the replaced one which is a bit displaced. Features:
  - `r_hints`=`box` (border around `HINTS`).
  - `r_fore-color`=`green`.

- `v15`: **delete** `too,` + space (this operation belongs to group `mov-too`, because on a more abstract --non-diplomatic-- ground this would be considered a movement). Note that there is no hint for this operation; it is implicit in the next addition.

- `v16`: **add** `TOO.` (IDs=120-123) after `line` (this operation belongs to group `mov-too`) . Features:
  - `r_t-fore-color`=`green`.
  - `r_t-position`=`e`.
  - `r_t-offset-x`=`20` (leave more space to the right before the added text).
  - `r_t-offset-y=0.4th` (align to base text baseline).
  - 🚩 `version`=`beta` marks `v16` as staged version `beta`.

- `v17`: **annotate** the initial `I` with features (we target the initial `I` as it's the nearest character):
  - `r_t-fore-color`=`blue`.
  - `note`=`12`.
  - `r_hints`=`note-underline`. This is assumed to have a `note` placeholder to be filled with the text (here "12"), and a `r_color` placeholder for its color.
  - `r_fore-color`=`blue`.
  - `r_h-scale-x`=`2`. This doubles the width of the note's text, as its RBR is relative to a single `I` character which would make it too narrow.
  - `r_h-rotation`=`-45`. This passes a variable `rotation`=`-45` to the hint so that it can override its `rotation` property. This allows applying a rotation to this hint programmatically.

👉 The **resulting texts** for staged versions are:

- `alpha`:

```txt
This test shows all operation
types.
It is not long nor complex.
This is another line TOO.
```

- `beta`:

```txt
This test shows all operation
types AND SOME HINTS.
It is not long nor complex.
This is another line TOO.
```

👉 The **hints** assumed by these operations are summarized here, each with its placeholder variables:

- `box`: a box drawn around some content. This hint uses `scaleX` and `scaleY` to make this box bigger than the RBR it should enclose.
  - `r_fore-color`: the box outline color.
- `diagonal-stroke`: a diagonal stroke.
  - `r_fore-color`: the line color.
- `note`: a text note. This is a hint, not text which is part of the version (this is only base text or additional text).
  - `note`: the note's text.
  - `r_fore-color`: the text color.
- `note-interlinear-above`: an interlinear note above the reference line. This is equal to `note` but is offset downwards.
- `note-underline`: equal to `note`, but with added underline text decoration to the note's text.

The same operations in their parsable format (DSL) are listed here:

```txt
35: [r_char-offsets="35:x=100 70:x=100"]
1x3- [r_hints=diagonal-stroke r_fore-color=red]
4=T [r_t-position=n r_fore-color=red r_font-size=14]
14x2- [r_hints=diagonal-stroke r_fore-color=red]
19+]s [r_t-position=ne r_fore-color=red r_font-size=14]
64x4: @swap-complex-long [note=1 r_hints=note-interlinear-above r_fore-color=red]
60x3: @swap-complex-long [note=2 r_hints=note-interlinear-above r_fore-color=red]
52x7: @swap-complex-long [note=3 r_hints=note-interlinear-above r_fore-color=red]
52x7<>64x4 [r_fore-color=red *version^=alpha]
40- @add-stuff [r_hints=diagonal-stroke r_fore-color=green]
39+]" AND SOME STUFF." @add-stuff [r_t-position=e r_t-offset-y=0.4th r_fore-color=green]
107x6: @stuff-hints [r_hints=box r_fore-color=green]
107x6=HINTS.@stuff-hints [r_t-position=n r_fore-color=green r_position=n r_t-displaced-span=21x7 r_t-offset-y=-30 r_hints=box]
113x6: @stuff-hints [r_hints=box r_fore-color=green]
75x5- @mov-too
94+]" TOO."@mov-too [r_t-position=e r_t-offset-x=20 r_t-offset-y=0.4th r_fore-color=green *version^=beta]
1: [note=12 r_t-fore-color=blue r_fore-color=blue r_hints=note-underline r_h-scale-x=2 r_h-rotation=-45]
```
