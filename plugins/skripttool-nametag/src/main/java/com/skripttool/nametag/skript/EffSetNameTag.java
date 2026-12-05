package com.skripttool.nametag.skript;

import ch.njol.skript.lang.Effect;
import ch.njol.skript.lang.Expression;
import ch.njol.skript.lang.SkriptParser.ParseResult;
import ch.njol.util.Kleenean;
import com.skripttool.nametag.SkriptNameTagPlugin;
import org.bukkit.OfflinePlayer;
import org.bukkit.event.Event;
import org.jetbrains.annotations.Nullable;

/**
 * {@code set nametag of %player% to %string%}
 *
 * 머리 위 이름표 전체 문구를 정합니다.
 */
public class EffSetNameTag extends Effect {

    private Expression<OfflinePlayer> player;
    private Expression<String> text;

    @Override
    @SuppressWarnings("unchecked")
    public boolean init(Expression<?>[] exprs, int matchedPattern, Kleenean isDelayed, ParseResult parseResult) {
        this.player = (Expression<OfflinePlayer>) exprs[0];
        this.text = (Expression<String>) exprs[1];
        return true;
    }

    @Override
    protected void execute(Event event) {
        OfflinePlayer target = player.getSingle(event);
        String value = text.getSingle(event);
        if (target == null || value == null) {
            return;
        }
        SkriptNameTagPlugin.getInstance().getNameTagManager().setText(target, value);
    }

    @Override
    public String toString(@Nullable Event event, boolean debug) {
        return "set nametag of " + player.toString(event, debug) + " to " + text.toString(event, debug);
    }
}
