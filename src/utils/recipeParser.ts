import { ParsedRecipe, RecipeIngredient, RecipeTopping } from '../types';

export class RecipeParser {
  /**
   * Parse recipe string format: r-{ingredients}|{toppings}|{param1}|{param2}
   * Example: r-2-20:14-10:17-200|3-5|3|2
   */
  static parseRecipeString(recipeString: string): ParsedRecipe | null {
    try {
      // Remove 'r-' prefix if present
      const cleanRecipe = recipeString.startsWith('r-') 
        ? recipeString.substring(2) 
        : recipeString;

      const parts = cleanRecipe.split('|');
      
      if (parts.length < 1) {
        return null;
      }

      const result: ParsedRecipe = {
        ingredients: [],
        toppings: [],
        params: []
      };

      // Parse ingredients (first part)
      if (parts[0]) {
        result.ingredients = this.parseIngredients(parts[0]);
      }

      // Parse toppings (second part)
      if (parts[1]) {
        result.toppings = this.parseToppings(parts[1]);
      }

      // Parse additional parameters (remaining parts)
      if (parts.length > 2) {
        result.params = parts.slice(2);
      }

      return result;
    } catch (error) {
      console.error('Failed to parse recipe string:', error);
      return null;
    }
  }

  private static parseIngredients(ingredientsStr: string): RecipeIngredient[] {
    const ingredients: RecipeIngredient[] = [];
    
    if (!ingredientsStr.trim()) {
      return ingredients;
    }

    // Split by colon to get individual ingredients
    const ingredientPairs = ingredientsStr.split(':');
    
    for (const pair of ingredientPairs) {
      const parts = pair.split('-');
      if (parts.length === 2) {
        const dispenserId = parseInt(parts[0], 10);
        const quantity = parseInt(parts[1], 10);
        
        if (!isNaN(dispenserId) && !isNaN(quantity) && quantity > 0) {
          ingredients.push({
            dispenserId: dispenserId + 1, // Add 1 as per the original code
            quantity
          });
        }
      }
    }

    return ingredients;
  }

  private static parseToppings(toppingsStr: string): RecipeTopping[] {
    const toppings: RecipeTopping[] = [];
    
    if (!toppingsStr.trim()) {
      return toppings;
    }

    // Split by colon to get individual toppings
    const toppingPairs = toppingsStr.split(':');
    
    for (const pair of toppingPairs) {
      const parts = pair.split('-');
      if (parts.length === 2) {
        const dispenserId = parseInt(parts[0], 10);
        const quantity = parseInt(parts[1], 10);
        
        if (!isNaN(dispenserId) && !isNaN(quantity) && quantity > 0) {
          toppings.push({
            dispenserId: dispenserId + 1, // Add 1 as per the original code
            quantity
          });
        }
      }
    }

    return toppings;
  }

  /**
   * Generate a load message format: load|{dispenserId1-weight1}:{dispenserId2-weight2}:...
   */
  static generateLoadMessage(dispensers: { [key: string]: { currentLevel: number } }): string {
    const dispenserPairs = Object.entries(dispensers)
      .map(([id, dispenser]) => `${id}-${dispenser.currentLevel}`)
      .join(':');
    
    return `load|${dispenserPairs}`;
  }

  /**
   * Update dispenser levels based on recipe consumption
   */
  static updateDispenserLevels(
    dispensers: { [key: string]: { name: string; currentLevel: number; maxLevel: number } },
    recipe: ParsedRecipe
  ): { [key: string]: { name: string; currentLevel: number; maxLevel: number } } {
    const updatedDispensers = { ...dispensers };

    // Deduct ingredient quantities
    for (const ingredient of recipe.ingredients) {
      const dispenserId = ingredient.dispenserId.toString();
      if (updatedDispensers[dispenserId]) {
        updatedDispensers[dispenserId] = {
          ...updatedDispensers[dispenserId],
          currentLevel: Math.max(0, 
            updatedDispensers[dispenserId].currentLevel - ingredient.quantity
          )
        };
      }
    }

    // Deduct topping quantities
    for (const topping of recipe.toppings) {
      const dispenserId = topping.dispenserId.toString();
      if (updatedDispensers[dispenserId]) {
        updatedDispensers[dispenserId] = {
          ...updatedDispensers[dispenserId],
          currentLevel: Math.max(0, 
            updatedDispensers[dispenserId].currentLevel - topping.quantity
          )
        };
      }
    }

    return updatedDispensers;
  }
}
