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
 * {@code show nametag of %player%}
 *
 * 숨긴 이름표를 다시 보이게 합니다.
 */
public class EffShowNameTag extends Effect {

    private Expression<OfflinePlayer> player;

    @Override
    @SuppressWarnings("unchecked")
    public boolean init(Expression<?>[] exprs, int matchedPattern, Kleenean isDelayed, ParseResult parseResult) {
        this.player = (Expression<OfflinePlayer>) exprs[0];
        return true;
    }

    @Override
    protected void execute(Event event) {
        OfflinePlayer target = player.getSingle(event);
        if (target == null) {
            return;
        }
        SkriptNameTagPlugin.getInstance().getNameTagManager().show(target);
    }

    @Override
    public String toString(@Nullable Event event, boolean debug) {
        return "show nametag of " + player.toString(event, debug);
    }
}
