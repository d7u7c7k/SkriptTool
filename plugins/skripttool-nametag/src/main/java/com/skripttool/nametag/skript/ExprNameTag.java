package com.skripttool.nametag.skript;

import ch.njol.skript.lang.Expression;
import ch.njol.skript.lang.SimpleExpression;
import ch.njol.skript.lang.SkriptParser.ParseResult;
import ch.njol.util.Kleenean;
import com.skripttool.nametag.SkriptNameTagPlugin;
import org.bukkit.OfflinePlayer;
import org.bukkit.event.Event;
import org.jetbrains.annotations.Nullable;

/**
 * {@code nametag of %player%}
 *
 * 지금 설정된 이름표 문구(접두사 + 문구 + 접미사)를 읽습니다.
 * 아직 정하지 않았으면 플레이어 이름이 나옵니다.
 */
public class ExprNameTag extends SimpleExpression<String> {

    private Expression<OfflinePlayer> player;

    @Override
    @SuppressWarnings("unchecked")
    public boolean init(Expression<?>[] exprs, int matchedPattern, Kleenean isDelayed, ParseResult parseResult) {
        this.player = (Expression<OfflinePlayer>) exprs[0];
        return true;
    }

    @Override
    protected String[] get(Event event) {
        OfflinePlayer target = player.getSingle(event);
        if (target == null) {
            // Skript 는 null 대신 빈 배열을 기대합니다. (null 을 돌려주면 호출한 쪽에서 예외가 납니다)
            return new String[0];
        }
        return new String[]{SkriptNameTagPlugin.getInstance().getNameTagManager().getText(target)};
    }

    @Override
    public boolean isSingle() {
        return true;
    }

    @Override
    public Class<? extends String> getReturnType() {
        return String.class;
    }

    @Override
    public String toString(@Nullable Event event, boolean debug) {
        return "nametag of " + player.toString(event, debug);
    }
}
