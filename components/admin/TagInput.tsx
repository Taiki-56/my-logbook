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

  // * Search every language, but label each suggestion with the current language's name
  const suggestions = key
    ? options
        .filter((option) => !isSelected(option))
        .flatMap((option) => {
          const names = Object.entries(option.names);
          const match = names.find(([, name]) => normalizeTagName(name).includes(key));
          if (!match) return [];

          const label = option.names[locale] ?? option.names.ja ?? names[0][1];
          const hint = match[1] === label ? null : `${match[0]}: ${match[1]}`;
          return [{ option, label, hint }];
        })
        .slice(0, MAX_SUGGESTIONS)
    : [];

  const reset = () => {
    setQuery("");
    setActiveIndex(-1);
  };

  const selectOption = (option: TagOption) => {
    const name = option.names[locale];
    onChange([
      ...value,
      name ? { id: option.id, name } : { id: option.id, name: option.names.ja ?? query.trim(), isFallback: true }
    ]);
    reset();
  };

  const addTyped = () => {
    const name = query.trim();
    if (!name) return;

    // * Typing an existing name of this language selects that tag
    const existing = options.find((option) => normalizeTagName(option.names[locale] ?? "") === key);
    const duplicated = value.some((tag) => normalizeTagName(tag.name) === key || (existing && tag.id === existing.id));

    if (duplicated) return reset();
    if (existing) return selectOption(existing);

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
      if (active) selectOption(active.option);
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
        {suggestions.map(({ option, label, hint }, index) => (
          <li
            key={option.id}
            id={`tag-suggestion-${index}`}
            role="option"
            aria-selected={index === activeIndex}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => selectOption(option)}
            className={`px-3 py-1.5 text-[13px] text-[#1b1c1c] cursor-pointer hover:bg-[#f0f5ff] ${index === activeIndex ? "bg-[#f0f5ff]" : ""}`}>
            {label}
            {hint && <span className="ml-2 text-[11px] text-gray-500">({hint})</span>}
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
