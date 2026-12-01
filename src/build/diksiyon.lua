-- Pandoc filter for the Diksiyon Atölyesi books.
-- * Wraps pause (/, //, ///) and intonation (↗ ↘ →) marks in spans.
-- * For DOCX output: maps block classes and spans to Word custom styles,
--   swaps SVG figures for PNG and labels exercise boxes.

local is_docx = FORMAT:match("docx") ~= nil

local MARKS = {
  ["/"] = "pause", ["//"] = "pause", ["///"] = "pause",
  ["↗"] = "tone", ["↘"] = "tone", ["→"] = "tone", ["↘↗"] = "tone", ["↗↗"] = "tone",
}

local CHAR_STYLES = { v = "Vurgu", pause = "Durak", tone = "Tonlama" }

function Str(el)
  local cls = MARKS[el.text]
  if cls then
    local span = pandoc.Span({ pandoc.Str(el.text) }, pandoc.Attr("", { cls }))
    if is_docx then span.attributes["custom-style"] = CHAR_STYLES[cls] end
    return span
  end
end

function Span(el)
  if is_docx then
    for _, c in ipairs(el.classes) do
      if CHAR_STYLES[c] then
        el.attributes["custom-style"] = CHAR_STYLES[c]
        return el
      end
    end
  end
end

function Image(el)
  if is_docx and el.src:match("%.svg$") then
    el.src = el.src:gsub("%.svg$", ".png")
  end
  return el
end

local BOX_STYLES = {
  exercise = "Egzersiz", reading = "Okuma", sound = "Ses Kartı",
  tip = "İpucu", warn = "Uyarı", note = "Not",
}

local function style_blocks(blocks, style)
  -- apply a paragraph style to plain paragraphs, recursing into quotes
  local out = {}
  for _, b in ipairs(blocks) do
    if b.t == "Para" or b.t == "Plain" then
      table.insert(out, pandoc.Div({ b }, pandoc.Attr("", {}, { ["custom-style"] = style })))
    elseif b.t == "BlockQuote" then
      table.insert(out, pandoc.Div(b.content, pandoc.Attr("", {}, { ["custom-style"] = style .. " Alıntı" })))
    else
      table.insert(out, b)
    end
  end
  return out
end

function Div(el)
  if not is_docx then return nil end
  local cls = el.classes[1]
  if cls == "twister" then
    local out = {}
    local focus = el.attributes["focus"]
    for i, b in ipairs(el.content) do
      local style = (i == 1) and "Tekerleme" or "Tekerleme Not"
      if i == 1 and focus then
        local inl = pandoc.List({ pandoc.Span({ pandoc.Str(focus) }, pandoc.Attr("", {}, { ["custom-style"] = "Odak" })),
                                  pandoc.Space() })
        inl:extend(b.content)
        b = pandoc.Para(inl)
      end
      table.insert(out, pandoc.Div({ b }, pandoc.Attr("", {}, { ["custom-style"] = style })))
    end
    return out
  end
  local style = BOX_STYLES[cls]
  if style then
    local blocks = style_blocks(el.content, style)
    if cls == "tip" or cls == "warn" or cls == "note" then
      local label = ({ tip = "İpucu", warn = "Dikkat", note = "Not" })[cls]
      table.insert(blocks, 1, pandoc.Div({ pandoc.Para({ pandoc.Strong({ pandoc.Str(label) }) }) },
        pandoc.Attr("", {}, { ["custom-style"] = style })))
    end
    return blocks
  end
end
