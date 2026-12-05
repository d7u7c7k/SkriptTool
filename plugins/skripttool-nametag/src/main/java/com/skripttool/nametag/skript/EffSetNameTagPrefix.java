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
 * {@code set nametag prefix of %player% to %string%}
 *
 * 이름 앞에 붙는 칭호를 정합니다.
 */
public class EffSetNameTagPrefix extends Effect {

    private Expression<OfflinePlayer> player;
    private Expression<String> prefix;

    @Override
    @SuppressWarnings("unchecked")
    public boolean init(Expression<?>[] exprs, int matchedPattern, Kleenean isDelayed, ParseResult parseResult) {
        this.player = (Expression<OfflinePlayer>) exprs[0];
        this.prefix = (Expression<String>) exprs[1];
        return true;
    }

    @Override
    protected void execute(Event event) {
        OfflinePlayer target = player.getSingle(event);
        String value = prefix.getSingle(event);
        if (target == null || value == null) {
            return;
        }
        SkriptNameTagPlugin.getInstance().getNameTagManager().setPrefix(target, value);
    }

    @Override
    public String toString(@Nullable Event event, boolean debug) {
        return "set nametag prefix of " + player.toString(event, debug) + " to " + prefix.toString(event, debug);
    }
}
