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
 * {@code set nametag suffix of %player% to %string%}
 *
 * 이름 뒤에 붙는 표시를 정합니다.
 */
public class EffSetNameTagSuffix extends Effect {

    private Expression<OfflinePlayer> player;
    private Expression<String> suffix;

    @Override
    @SuppressWarnings("unchecked")
    public boolean init(Expression<?>[] exprs, int matchedPattern, Kleenean isDelayed, ParseResult parseResult) {
        this.player = (Expression<OfflinePlayer>) exprs[0];
        this.suffix = (Expression<String>) exprs[1];
        return true;
    }

    @Override
    protected void execute(Event event) {
        OfflinePlayer target = player.getSingle(event);
        String value = suffix.getSingle(event);
        if (target == null || value == null) {
            return;
        }
        SkriptNameTagPlugin.getInstance().getNameTagManager().setSuffix(target, value);
    }

    @Override
    public String toString(@Nullable Event event, boolean debug) {
        return "set nametag suffix of " + player.toString(event, debug) + " to " + suffix.toString(event, debug);
    }
}
