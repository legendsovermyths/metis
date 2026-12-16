use async_trait::async_trait;

use crate::{
    app::{explanation::ExplanationSource, resource::resource::Resource},
    db::repo::Repository,
    error::{MetisError, Result},
    task::{
        ctx::NodeCtx,
        node::TaskNode,
        store::require,
        tasks::create_explanation::{
            material::{new_explanation_dir, write_brief, LessonPlan},
            nodes::discover::Discover,
            ExplanationField, ExplanationStore,
        },
    },
};

pub struct LoadProblem;

#[async_trait]
impl TaskNode<ExplanationStore> for LoadProblem {
    async fn execute(&self, ctx: &NodeCtx<ExplanationStore>) -> Result<()> {
        let params = ctx.read(|s| require(&s.params, "params")).await?;
        let ExplanationSource::Problem {
            problem_resource_id,
            solution_resource_id,
        } = params.source
        else {
            return Err(MetisError::ParamsError(
                "load_problem needs a problem source".to_string(),
            ));
        };
        let problem = Repository::<Resource>::find_by_id(&problem_resource_id)?.escape();
        let solution = Repository::<Resource>::find_by_id(&solution_resource_id)?.escape();
        let brief = format!(
            "## Problem\n\n{}\n\n## Solution\n\n{}",
            problem.get_content(None, None).await?.trim(),
            solution.get_content(None, None).await?.trim()
        );

        let explanation_dir = new_explanation_dir()?;
        write_brief(&explanation_dir, 0, &brief)?;
        let plan = vec![LessonPlan {
            title: problem.title.clone(),
            question: String::new(),
            lands_on: Vec::new(),
            why: String::new(),
            pages: (0, 0),
        }];

        ctx.write(|s| {
            s.title = Some(problem.title);
            s.explanation_dir = Some(explanation_dir);
            s.plan = Some(plan);
        })
        .await;
        Ok(())
    }

    fn key(&self) -> &str {
        "load_problem"
    }

    fn outputs(&self, _: &NodeCtx<ExplanationStore>) -> &[ExplanationField] {
        &[
            ExplanationField::title,
            ExplanationField::explanation_dir,
            ExplanationField::plan,
        ]
    }

    async fn next(
        &self,
        _: &NodeCtx<ExplanationStore>,
    ) -> Option<Vec<Box<dyn TaskNode<ExplanationStore>>>> {
        Some(vec![Box::new(Discover::new(0))])
    }
}
