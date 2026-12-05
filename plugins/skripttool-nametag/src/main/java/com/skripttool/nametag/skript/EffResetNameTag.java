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
 * {@code reset nametag of %player%}
 *
 * 직접 정한 문구·접두사·접미사를 지우고 원래 플레이어 이름으로 돌립니다.
 */
public class EffResetNameTag extends Effect {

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
        SkriptNameTagPlugin.getInstance().getNameTagManager().reset(target);
    }

    @Override
    public String toString(@Nullable Event event, boolean debug) {
        return "reset nametag of " + player.toString(event, debug);
    }
}
