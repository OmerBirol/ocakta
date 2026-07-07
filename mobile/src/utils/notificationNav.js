export function getNotificationTarget(item) {
  const recipeId = item.recipe?.id || item.recipe_id || item.recipeId;
  const actorId = item.actor?.id || item.actor_id || item.actorId;
  if (recipeId) return { screen: "RecipeDetail", params: { id: recipeId } };
  if (actorId) return { screen: "UserProfile", params: { id: actorId } };
  return null;
}

export function openNotification(navigation, item) {
  const target = getNotificationTarget(item);
  if (target) navigation.navigate(target.screen, target.params);
}
