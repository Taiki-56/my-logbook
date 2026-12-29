"use client";

/**
 * Tag input for the post editor. Suggests existing tags so the same tag is not created twice,
 * and lets the admin rename a selected tag for the language being edited.
 */

import { getTagOptionsAction } from "@/actions/tag";
import normalizeTagName from "@/helpers/normalizeTagName";
import { TagInput as SelectedTag } from "@/schemas/postSchema";
import { Locale } from "@/types/config";
import { TagOption } from "@/types/tag";
import { Pencil, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";

type Props = {
  value: SelectedTag[];
  locale: Locale;
  onChange: (tags: SelectedTag[]) => void;
};

const MAX_SUGGESTIONS = 8;

/** Combobox that selects existing tags or adds new ones. */
const TagInput = ({ value, locale, onChange }: Props) => {
  const t = useTranslations("Admin.editor.tagInput");
  const [options, setOptions] = useState<TagOption[]>([]);
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(-1);
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [editingName, setEditingName] = useState("");

  useEffect(() => {
    getTagOptionsAction()
      .then(setOptions)
      .catch((error) => console.error("Failed to load tags:", error));
  }, []);

  const key = normalizeTagName(query);
  const isSelected = (option: TagOption) => value.some((tag) => tag.id === option.id);

  // * Match names in every language, but only suggest tags that have a name in the current one
  const suggestions = key
    ? options
        .flatMap((option) => {
          const label = option.names[locale];
          const matches = Object.values(option.names).some((name) => normalizeTagName(name).includes(key));
          return label && matches && !isSelected(option) ? [{ option, label }] : [];
        })
        .slice(0, MAX_SUGGESTIONS)
    : [];

  const reset = () => {
    setQuery("");
    setActiveIndex(-1);
  };

  const selectOption = (option: TagOption, name: string) => {
    onChange([...value, { id: option.id, name }]);
    reset();
  };

  const addTyped = () => {
    const name = query.trim();
    // * A name made only of ignored characters (".", "-") has nothing to compare
    if (!name || !key) return;

    // * Typing an existing name of this language selects that tag
    const existing = options.find((option) => normalizeTagName(option.names[locale] ?? "") === key);
    const duplicated = value.some((tag) => normalizeTagName(tag.name) === key || (existing && tag.id === existing.id));

    if (duplicated) return reset();
    if (existing) return selectOption(existing, existing.names[locale]!);

    onChange([...value, { name }]);
    reset();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    // * Enter also confirms Japanese IME conversion, which must not add a tag
    if (e.nativeEvent.isComposing) return;

    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      const step = e.key === "ArrowDown" ? 1 : -1;
      const count = suggestions.length;
      if (count) setActiveIndex((index) => (index < 0 && step < 0 ? count - 1 : (index + step + count) % count));
    } else if (e.key === "Enter") {
      e.preventDefault();
      const active = suggestions[activeIndex];
      if (active) selectOption(active.option, active.label);
      else addTyped();
    } else if (e.key === "Escape") {
      reset();
    }
  };

  const finishRename = () => {
    if (editingIndex === null) return;

    const name = editingName.trim();
    if (name && name !== value[editingIndex].name) {
      onChange(value.map((tag, i) => (i === editingIndex ? { id: tag.id, name } : tag)));
    }
    setEditingIndex(null);
  };

  return (
    <div>
      <div className="flex gap-2">
        <input
          type="text"
          role="combobox"
          aria-expanded={suggestions.length > 0}
          aria-controls="tag-suggestions"
          aria-activedescendant={activeIndex >= 0 ? `tag-suggestion-${activeIndex}` : undefined}
          aria-label={t("placeholder")}
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setActiveIndex(-1);
          }}
          onKeyDown={handleKeyDown}
          placeholder={t("placeholder")}
          className="flex-1 min-w-0 px-3 py-2 text-[13px] text-[#1b1c1c] border border-[#c1c6d7] rounded outline-none focus:border-[#0058c3]"
        />
        <button
          type="button"
          onClick={addTyped}
          className="px-3 py-2 text-[13px] text-white bg-[#414754] rounded hover:bg-[#1b1c1c] transition-colors whitespace-nowrap">
          {t("add")}
        </button>
      </div>

      <ul
        id="tag-suggestions"
        role="listbox"
        className={suggestions.length ? "mt-1 border border-[#c1c6d7] rounded bg-white shadow-sm" : "hidden"}>
        {suggestions.map(({ option, label }, index) => (
          <li
            key={option.id}
            id={`tag-suggestion-${index}`}
            role="option"
            aria-selected={index === activeIndex}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => selectOption(option, label)}
            className={`px-3 py-1.5 text-[13px] text-[#1b1c1c] cursor-pointer hover:bg-[#f0f5ff] ${index === activeIndex ? "bg-[#f0f5ff]" : ""}`}>
            {label}
          </li>
        ))}
      </ul>

      <div className="flex flex-wrap gap-2 mt-3">
        {value.map((tag, index) => (
          <span
            key={tag.id ?? tag.name}
            title={tag.isFallback ? t("fallbackHint") : undefined}
            className={`flex items-center gap-1 bg-[#f0f5ff] text-[#0058c3] border border-[#0058c3] px-2 py-1 rounded text-[11px] font-medium ${tag.isFallback ? "border-dashed" : ""}`}>
            {editingIndex === index ? (
              <input
                autoFocus
                aria-label={t("rename")}
                value={editingName}
                onChange={(e) => setEditingName(e.target.value)}
                onBlur={finishRename}
                onKeyDown={(e) => {
                  if (e.nativeEvent.isComposing) return;
                  if (e.key === "Enter") {
                    e.preventDefault();
                    finishRename();
                  } else if (e.key === "Escape") {
                    setEditingIndex(null);
                  }
                }}
                className="w-24 bg-white text-[#1b1c1c] px-1 outline-none"
              />
            ) : (
              <>
                {tag.name}
                <button
                  type="button"
                  aria-label={`${t("rename")}: ${tag.name}`}
                  onClick={() => {
                    setEditingIndex(index);
                    setEditingName(tag.name);
                  }}>
                  <Pencil className="w-3 h-3" />
                </button>
              </>
            )}
            <button
              type="button"
              aria-label={`${t("remove")}: ${tag.name}`}
              onClick={() => onChange(value.filter((_, i) => i !== index))}
              className="hover:text-red-500">
              <X className="w-3 h-3" />
            </button>
          </span>
        ))}
      </div>
    </div>
  );
};

export default TagInput;
