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
 * {@code hide nametag of %player%}
 *
 * 머리 위 이름표를 숨깁니다. 문구는 저장해 두었다가 다시 보여 줄 수 있습니다.
 */
public class EffHideNameTag extends Effect {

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
        SkriptNameTagPlugin.getInstance().getNameTagManager().hide(target);
    }

    @Override
    public String toString(@Nullable Event event, boolean debug) {
        return "hide nametag of " + player.toString(event, debug);
    }
}
