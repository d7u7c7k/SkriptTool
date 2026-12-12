package com.skripttool.nametag;

/**
 * 한 플레이어의 이름표 설정.
 * Skript 문법으로 바뀌는 값만 담고, 실제 표시는 {@link NameTagManager} 가 맡습니다.
 */
public final class NameTagData {

    /** 이름표 전체 문구. 비어 있으면 플레이어 이름을 씁니다. */
    private String text = "";

    /** 이름 앞에 붙는 칭호. */
    private String prefix = "";

    /** 이름 뒤에 붙는 표시. */
    private String suffix = "";

    /** 머리 위 이름표를 숨겼는지. */
    private boolean hidden = false;

    public String getText() {
        return text;
    }

    public void setText(String text) {
        this.text = text == null ? "" : text;
    }

    public String getPrefix() {
        return prefix;
    }

    public void setPrefix(String prefix) {
        this.prefix = prefix == null ? "" : prefix;
    }

    public String getSuffix() {
        return suffix;
    }

    public void setSuffix(String suffix) {
        this.suffix = suffix == null ? "" : suffix;
    }

    public boolean isHidden() {
        return hidden;
    }

    public void setHidden(boolean hidden) {
        this.hidden = hidden;
    }

    /** 아무것도 정하지 않은 상태. 이때는 바닐라 이름표를 그대로 둡니다. */
    public boolean isEmpty() {
        return text.isEmpty() && prefix.isEmpty() && suffix.isEmpty() && !hidden;
    }

    /** 문구·접두사·접미사를 모두 지웁니다(숨김은 따로). */
    public void clearText() {
        this.text = "";
        this.prefix = "";
        this.suffix = "";
    }
}
